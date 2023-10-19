import pyomo.environ as pyo

# Class-level constants
IMBALANCE = 0
CONGESTION = 1
WIND = 0
SOLAR = 1
PTU_DIVISOR = 4
MWTOKW_MULTIPLIER = 1000


class Computation:
    def __init__(self):
        self.run_status = "Starting computation"
        self.stop_flag = False

    def define_model(self, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, vastrecht):
        try:
            print("---Defining model...")
            self.run_status = "Defining model"
            # Define the Pyomo model
            model = pyo.ConcreteModel()

            # Define decision variables
            basic_vars = ['charge_i', 'discharge_i', 'charge_c', 'discharge_c', 'curtail_solar']
            for var_name in basic_vars:
                model.add_component(var_name, pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output)))
            model.soc = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, max_soc))
            # The maximum amount of electricity charged from the grid at one PTU for the entire year.
            model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals)
            # The maximum amount of electricity charged from the grid at one PTU every week.
            model.grid_max_charge_peak = pyo.Var(
                range(weekly_intervals_count), within=pyo.NonNegativeReals)

            if windSolarChecked[WIND] == False:
                print(">>>No wind generation")
            if windSolarChecked[SOLAR] == False:
                print(">>>No solar generation")
            if imbalanceCongestionChecked[IMBALANCE] == False:
                print(">>>No imbalance market")
            if imbalanceCongestionChecked[CONGESTION] == False:
                print(">>>No congestion market")

            # Define objective function
            def objective_rule(model):
                # Initialize your sum accumulator
                total = 0

                # Iterate through each time step
                for t in timesteps:
                    # Add common terms to total
                    if imbalanceCongestionChecked[IMBALANCE] and price_i_charge[t] is not None and price_i_discharge[t] is not None:
                        total += (
                            price_i_discharge[t] * efficiency * model.discharge_i[t]
                            - price_i_charge[t] * efficiency * model.charge_i[t]
                            - charge_cost * model.charge_i[t]
                            - discharge_cost * model.discharge_i[t]) / PTU_DIVISOR

                    # If both price_c and volume_c are available, add additional terms
                    if imbalanceCongestionChecked[CONGESTION] and price_c[t] is not None and volume_c[t] is not None:
                        # Add additional terms to total
                        total += (
                            price_c[t] * efficiency * model.discharge_c[t]
                            - price_c[t] * efficiency * model.charge_c[t]
                            - charge_cost * model.charge_c[t]
                            - discharge_cost * model.discharge_c[t]
                        ) / PTU_DIVISOR

                    # only curtailment for solar
                    if windSolarChecked[SOLAR]:
                        total -= (curtailment_cost * model.curtail_solar[t]) / PTU_DIVISOR

                # Subtract transport costs
                total -= model.grid_charge_peak * KWcontract_costs * MWTOKW_MULTIPLIER
                total -= sum(model.grid_max_charge_peak[w] * KWmax_costs *
                             MWTOKW_MULTIPLIER for w in range(weekly_intervals_count))
                total -= vastrecht

                return total

            model.obj = pyo.Objective(rule=objective_rule, sense=pyo.maximize)

            return model
        except AttributeError as ae:
            print(f"AttributeError: {ae}")
            return None
        except TypeError as te:
            print(f"TypeError: {te}")
            return None
        except Exception as e:
            print(f"General exception: {e}")
            return None

    def define_constraints(self, model, timesteps, price_c, volume_c, renewable_generation, solar_generation, wind_generation, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc, weekly_intervals, weekly_intervals_count, grid_connection):
        print("---Defining constraints...")

        self.run_status = "Defining constraints"
        # Define model constraints
        # --------------------------------CHARGE/DISCHARGE CONSTRAINTS-------------------------------------
        model.charge_discharge_con = pyo.ConstraintList()

        for t in timesteps:
            # If Imbalance is not present, charge and discharge cannot occur on this market
            if not imbalanceCongestionChecked[IMBALANCE]:
                model.charge_i[t].fix(0)
                model.discharge_i[t].fix(0)

            # If Congestion is not present, charge and discharge cannot occur on this market
            if not imbalanceCongestionChecked[CONGESTION]:
                model.charge_c[t].fix(0)
                model.discharge_c[t].fix(0)

            # If Solar is not present, solar curtailment cannot occur
            if not windSolarChecked[SOLAR]:
                model.curtail_solar[t].fix(0)

            # Charging and discharging cannot occur simultaneously for both markets
            model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] <= power_output)
            model.charge_discharge_con.add(model.charge_c[t] + model.discharge_c[t] <= power_output)

            # trading on one market per interval
            model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] + model.charge_c[t] + model.discharge_c[t] <= power_output)

            # Maximal current trough cable to grid, only curtailement for solar, discharge_c is 0 when congestion is not present
            model.charge_discharge_con.add(model.discharge_i[t] + model.discharge_c[t] +
                                           renewable_generation[t] - model.curtail_solar[t] <= grid_connection)

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(model.charge_i[t] + model.charge_c[t] <= power_output)
            model.charge_discharge_con.add(model.discharge_i[t] + model.discharge_c[t] <= power_output)

            # GOPACS specified volume in MW, Charge rate on Price C market cannot exceed Volume C (when Volume C is positive)
            if volume_c[t] is not None and volume_c[t] > 0:
                model.charge_discharge_con.add(model.charge_c[t] <= volume_c[t])

            # GOPACS specified volume in MW, Discharge rate on Price C market cannot exceed Volume C (when Volume C is negative) - WORKS
            if volume_c[t] is not None and volume_c[t] < 0:
                model.charge_discharge_con.add(model.discharge_c[t] <= abs(volume_c[t]))

        # --------------------------------STATE OF CHARGE CONSTRAINTS-------------------------------------
        def soc_rule(model, t):
            if t == timesteps[0]:
                return model.soc[t] == max_soc/2  # 50% of max_soc 56 MWh
            else:
                if price_c[t] is not None and volume_c[t] is not None:
                    return model.soc[t] == (model.soc[t-1] +
                                            (efficiency * model.charge_i[t] + efficiency * model.charge_c[t] -
                                             efficiency * model.discharge_i[t] - efficiency * model.discharge_c[t])/PTU_DIVISOR)
                else:
                    return model.soc[t] == (model.soc[t-1] +
                                            (efficiency * model.charge_i[t] -
                                             efficiency * model.discharge_i[t])/PTU_DIVISOR)

        model.soc_con = pyo.Constraint(timesteps, rule=soc_rule)

        # --------------------------------CURTAILMENT CONSTRAINTS-------------------------------------

        # Rule 0: curtail_solar should be less than or equal to renewable_generation - wind_generation, or zero if the former is negative.
        def curtailment_rule(model, t):
            if renewable_generation[t]-wind_generation[t] < 0:
                return model.curtail_solar[t] == 0
            else:
                return model.curtail_solar[t] <= renewable_generation[t]-wind_generation[t]

        # Rule 1: If charging, curtail_solar should be 0
        def no_curtail_when_charging_rule(model, t):
            if model.charge_i[t] > 0 or model.charge_c[t] > 0:
                return model.curtail_solar[t] == 0
            else:
                return pyo.Constraint.Skip

        # Rule 2: If idle, curtail_solar should be 0
        def no_curtail_when_idle_rule(model, t):
            if model.charge_i[t] == 0 and model.charge_c[t] == 0 and model.discharge_i[t] == 0 and model.discharge_c[t] == 0:
                return model.curtail_solar[t] == 0
            else:
                return pyo.Constraint.Skip

        # Rule 3: If discharging, curtail_solar should be less than the total discharge
        def curtail_when_discharging_rule(model, t):
            return model.curtail_solar[t] <= model.discharge_i[t] + model.discharge_c[t]

        model.curtailment_con = pyo.Constraint(timesteps, rule=curtailment_rule)
        # model.no_curtail_when_charging_con = pyo.Constraint(timesteps, rule=no_curtail_when_charging_rule)
        # model.no_curtail_when_idle_con = pyo.Constraint(timesteps, rule=no_curtail_when_idle_rule)
        model.curtail_when_discharging_con = pyo.Constraint(timesteps, rule=curtail_when_discharging_rule)

        # --------------------------------TRANSPORT COST CONSTRAINTS-------------------------------------
        # Maximum grid charge peak constraint = grid_connection - WORKS
        model.grid_connection_charge_peak_con = pyo.Constraint(timesteps, rule=lambda model, t:
                                                               model.grid_charge_peak <= grid_connection)
        # Maximum grid charge peak constraint (KWContract), keep constant when reaching max - WORKS
        model.grid_charge_peak_con = pyo.Constraint(timesteps, rule=lambda model, t:
                                                    model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_charge_peak)

        # Maximum grid charge peak constraint for KWmax costs
        model.grid_max_charge_peak_con = pyo.ConstraintList()
        for w in range(weekly_intervals_count):
            for t in weekly_intervals[w]:
                # The charge peak can never cross the chosen charge peak
                model.grid_max_charge_peak_con.add(
                    model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_max_charge_peak[w])

                # The charge peak can never cross the grid connection
                model.grid_max_charge_peak_con.add(
                    model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= grid_connection)

        return model

    def solve_model(self, model, solver):
        print("---Solving model...")

        self.run_status = "Solving model"
        # Solve model
        # solvers: Gurobi, CPLEX, GLPK, CBC, SCIP, BARON, PICO, IPOPT, BONMIN, Couenne
        # working solvers: Gurobi
        """* [cbcpy](https://pypi.org/project/cbcpy).
        * [cvxpy](https://github.com/cvxpy/cvxpy)
        * [CyLP](https://github.com/coin-or/CyLP),
        * [Google's or-tools](https://developers.google.com/optimization),
        * [PuLP](https://github.com/coin-or/PuLP)/
        * [DiPPy](https://github.com/coin-or/Dip),
        * [python-mip](https://github.com/coin-or/python-mip),
        * [yaposib](https://github.com/coin-or/yaposib) """

        if solver == "gurobi":
            solver = pyo.SolverFactory('gurobi')
            # https://www.gurobi.com/documentation/current/refman/parameters.html
            # Adjust the MIP gap tolerance (lower values can lead to longer solve times but better solutions)
            # solver.options['MIPGap'] = 0.01
            # Set the number of threads to utilize (adjust based on your CPU cores)
            # solver.options['Threads'] = 1
            # solver.options['NodeMethod'] = 2  # Node method: 2 for concurrent, 1 for barrier (experiment with this)
            # solver.options['TimeLimit'] = 3600  # Set a time limit in seconds for the solver to terminate (adjust as needed)
            # solver.options['Presolve'] = 2  # Presolve level: 2 for aggressive presolve (can reduce problem size)
            # solver.options['Cuts'] = 3  # Cut generation: 3 for aggressive cut generation (can help in finding solutions faster)
            # solver.options['Heuristics'] = 0.8  # Heuristic optimization: 0.8 for moderate use of heuristics
            # solver.options['MIPFocus'] = 1  # MIP focus: 1 for balanced focus between finding feasible and optimal solutions
            solver.options['InfUnbdInfo'] = 1
            solver.options['LogToConsole'] = 1
            results = solver.solve(model, tee=True)  # set True for debugging

            # check if status is not okay, then return None
            if results.solver == None or results.solver.status != pyo.SolverStatus.ok:
                print("---Solving not possible")
                self.run_status = "Solving not possible"
                return None

            self.run_status = "Processing model"

            print("---solver time: ", results.solver.time)

            return results.solver
        else:
            print("---Solver not found")
            return None

    def start_computation(self, solver, timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
                          renewable_generation, solar_generation, wind_generation, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, Bess_value,
                          charge_cost, discharge_cost, curtailment_cost, weekly_intervals, weekly_intervals_count, KWcontract_costs, KWmax_costs, vastrecht, grid_connection, taskId):
        print(
            "/////////////////////////////////////////////////////////////////////////////")
        print("---Starting computation for task: ", taskId)
        self.run_status = "Starting computation"

        if self.stop_flag:
            return None

        max_soc = power_output / Bess_value

        modelDefined = self.define_model(
            timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
            windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, vastrecht)

        if self.stop_flag:
            return None

        modelConstrained = self.define_constraints(
            modelDefined, timesteps, price_c, volume_c, renewable_generation,
            solar_generation, wind_generation, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc,
            weekly_intervals, weekly_intervals_count, grid_connection)

        if self.stop_flag:
            return None

        solver_result = self.solve_model(modelConstrained, solver)

        return solver_result, modelConstrained

    def get_run_status(self):
        return self.run_status

    def stop(self):
        self.stop_flag = True
