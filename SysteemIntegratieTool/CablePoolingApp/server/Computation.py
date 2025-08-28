import pyomo.environ as pyo
from Utils import validValue
from pyomo.environ import SolverManagerFactory
import os
import pandas as pd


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

    def define_model(self, timesteps, price_i_take, price_i_feed, price_c, volume_c, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc,
                      transportCostType, fixedkWcontract, kWfixedvalue, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, monthly_intervals_count, KWcontract_costs, KWmax_costs, 
                      vastrecht, grid_connection, renewable_generation, tckWh_cost):
        try:
            print("---Defining model...")

            self.run_status = "Defining model"
            # Define the Pyomo model
            model = pyo.ConcreteModel()

            # Define decision variables
            model.charge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output))
            model.discharge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output))
            model.charge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output))
            model.discharge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output))
            model.curtail_solar = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, power_output))
            model.soc = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, max_soc))
            # The maximum amount of electricity charged from the grid at one PTU for the entire year.
            if fixedkWcontract:
                model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals, bounds=(0, min(kWfixedvalue, power_output, grid_connection)))
            else:
                model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals, bounds=(0, min(power_output, grid_connection)))
            # The maximum amount of electricity charged from the grid at one PTU every week or every month.
            if transportCostType == 'week':
                if fixedkWcontract:
                    model.grid_weekly_charge_peak = pyo.Var(range(weekly_intervals_count), within=pyo.NonNegativeReals,
                                                    bounds=(0, min(kWfixedvalue, power_output, grid_connection)))
                else:
                    model.grid_weekly_charge_peak = pyo.Var(range(weekly_intervals_count), within=pyo.NonNegativeReals,
                                                    bounds=(0, min(power_output, grid_connection)))
            elif transportCostType == 'month':
                if fixedkWcontract:
                    model.grid_monthly_charge_peak = pyo.Var(range(monthly_intervals_count), within=pyo.NonNegativeReals,
                                                         bounds=(0, min(kWfixedvalue, power_output, grid_connection)))
                else:
                    model.grid_monthly_charge_peak = pyo.Var(range(monthly_intervals_count), within=pyo.NonNegativeReals,
                                                         bounds=(0, min(power_output, grid_connection)))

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
                
                # Validate timesteps and renewable_generation compatibility
                if timesteps is None:
                    print("ERROR: timesteps is None")
                    return 0
                    
                if len(timesteps) == 0:
                    print("ERROR: timesteps is empty")
                    return 0

                # Iterate through each time step
                for i, t in enumerate(timesteps):
                    try:
                        renewable_gen_temp = 0
                        # Add bounds checking for renewable_generation access
                        if validValue(renewable_generation, t):
                            renewable_gen_temp = renewable_generation[t]
                        # Add common terms to total
                        # Check if there is a regulation state 2. For regulation state 2, there will be a net position of zero.
                        if imbalanceCongestionChecked[IMBALANCE] and validValue(price_i_take, t) and validValue(price_i_feed, t):
                            if price_i_take[t] == price_i_feed[t]:
                                total += (
                                    price_i_feed[t] * efficiency * model.discharge_i[t]
                                    - price_i_take[t] * efficiency * model.charge_i[t]
                                    - charge_cost * model.charge_i[t]
                                    - discharge_cost * model.discharge_i[t]) / PTU_DIVISOR
                            else:
                                total += (
                                    -1e7 * efficiency * model.discharge_i[t]
                                    -1e7 * efficiency * model.charge_i[t]
                                    - charge_cost * model.charge_i[t]
                                    - discharge_cost * model.discharge_i[t]) / PTU_DIVISOR

                        # If both price_c and volume_c are available, add additional terms
                        if imbalanceCongestionChecked[CONGESTION] and validValue(price_c, t) and validValue(volume_c, t):
                            # Add additional terms to total
                            total += (
                                price_c[t] * efficiency * model.discharge_c[t]
                                - price_c[t] * efficiency * model.charge_c[t]
                                - charge_cost * model.charge_c[t]
                                - discharge_cost * model.discharge_c[t]
                            ) / PTU_DIVISOR
                        
                        if renewable_gen_temp <= 0:
                            total += -(model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp)) / PTU_DIVISOR * (tckWh_cost*MWTOKW_MULTIPLIER)
                        # elif renewable_gen_temp >= power_output:
                        #     pass

                        # only curtailment for solar
                        if windSolarChecked[SOLAR]:
                            total -= (curtailment_cost * model.curtail_solar[t]) / PTU_DIVISOR

                    except IndexError as ie:
                        print(f"ERROR: IndexError at timestep {i} (value {t}): {ie}")
                        print(f"DEBUG: Checking data lengths - price_i_take: {len(price_i_take) if price_i_take else 'None'}")
                        print(f"DEBUG: price_i_feed: {len(price_i_feed) if price_i_feed else 'None'}")
                        print(f"DEBUG: price_c: {len(price_c) if price_c else 'None'}")
                        print(f"DEBUG: volume_c: {len(volume_c) if volume_c else 'None'}")
                        raise ie

                # Subtract transport costs
                if fixedkWcontract:
                    total -= kWfixedvalue * KWcontract_costs * MWTOKW_MULTIPLIER
                else:
                    total -= model.grid_charge_peak * KWcontract_costs * MWTOKW_MULTIPLIER
                if transportCostType == 'week':
                    total -= sum(model.grid_weekly_charge_peak[w] * KWmax_costs *
                                 MWTOKW_MULTIPLIER for w in range(weekly_intervals_count))
                elif transportCostType == 'month':
                    total -= sum(model.grid_monthly_charge_peak[w] * KWmax_costs *
                                 MWTOKW_MULTIPLIER for w in range(monthly_intervals_count))
                total -= vastrecht

                return total

            model.obj = pyo.Objective(rule=objective_rule, sense=pyo.maximize)

            return model
        except IndexError as ie:
            print(f"IndexError in define_model: {ie}")
            return None
        except AttributeError as ae:
            print(f"AttributeError in define_model: {ae}")
            return None
        except TypeError as te:
            print(f"TypeError in define_model: {te}")
            return None
        except Exception as e:
            print(f"General exception in define_model: {e}")
            return None

    def define_constraints(self, model, timesteps, price_c, volume_c, price_i_take, price_i_feed, time_series, renewable_generation, wind_generation, windSolarChecked, 
                           imbalanceCongestionChecked, efficiency, power_output, max_soc, transportCostType, kWmaxweighted, weekly_intervals, weekly_intervals_count, 
                           monthly_intervals, monthly_intervals_count, grid_connection):
        print("---Defining constraints...")

        self.run_status = "Defining constraints"
        # Define model constraints
        try:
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

                # trading on one market per interval
                if imbalanceCongestionChecked[IMBALANCE] and imbalanceCongestionChecked[CONGESTION]:
                    model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] +
                                                   model.charge_c[t] + model.discharge_c[t] <= power_output)

                    # Combined charge and discharge rates at both markets must be respected
                    model.charge_discharge_con.add(model.charge_i[t] + model.charge_c[t] <= power_output)
                    model.charge_discharge_con.add(model.discharge_i[t] + model.discharge_c[t] <= power_output)
                elif imbalanceCongestionChecked[IMBALANCE]:
                    model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] <= power_output)
                elif imbalanceCongestionChecked[CONGESTION]:
                    model.charge_discharge_con.add(model.charge_c[t] + model.discharge_c[t] <= power_output)

                renewable_gen_temp = 0
                # Add bounds checking for renewable_generation access
                if validValue(renewable_generation, t):
                    renewable_gen_temp = renewable_generation[t]

                # Maximal current trough cable to grid, only curtailment for solar, discharge_c is 0 when congestion is not present
                model.charge_discharge_con.add(model.discharge_i[t] + model.discharge_c[t] +
                                               renewable_gen_temp - model.curtail_solar[t] <= grid_connection)

                if imbalanceCongestionChecked[CONGESTION] and validValue(volume_c, t):
                    if volume_c[t] > 0:
                        # GOPACS specified volume in MW, Charge rate on Price C market cannot exceed Volume C (when Volume C is positive)
                        model.charge_discharge_con.add(model.charge_c[t] <= volume_c[t])
                    elif volume_c[t] < 0:
                        # GOPACS specified volume in MW, Discharge rate on Price C market cannot exceed Volume C (when Volume C is negative) - WORKS
                        model.charge_discharge_con.add(model.discharge_c[t] <= abs(volume_c[t]))
                    else:
                        model.charge_c[t].fix(0)
                        model.discharge_c[t].fix(0)

            # --------------------------------STATE OF CHARGE CONSTRAINTS-------------------------------------

            def soc_rule(model, t):
                if t == timesteps[0]:
                    return model.soc[t] == max_soc/2  # 50% of max_soc 56 MWh
                else:
                    if validValue(price_c, t) and validValue(volume_c, t) and imbalanceCongestionChecked[CONGESTION] and imbalanceCongestionChecked[IMBALANCE]:
                        return model.soc[t] == (model.soc[t-1] +
                                                (efficiency * model.charge_i[t] + efficiency * model.charge_c[t] -
                                                efficiency * model.discharge_i[t] - efficiency * model.discharge_c[t])/PTU_DIVISOR)
                    else:
                        if validValue(price_i_take, t) and validValue(price_i_feed, t) and imbalanceCongestionChecked[IMBALANCE]:
                            return model.soc[t] == (model.soc[t-1] +
                                                    (efficiency * model.charge_i[t] -
                                                    efficiency * model.discharge_i[t])/PTU_DIVISOR)
                        elif validValue(price_c, t) and validValue(volume_c, t) and imbalanceCongestionChecked[CONGESTION]:
                            return model.soc[t] == (model.soc[t-1] +
                                                    (efficiency * model.charge_c[t] -
                                                    efficiency * model.discharge_c[t])/PTU_DIVISOR)
                        else:
                            return model.soc[t] == model.soc[t-1]

            model.soc_con = pyo.Constraint(timesteps, rule=soc_rule)

            # --------------------------------CURTAILMENT CONSTRAINTS-------------------------------------
            if windSolarChecked[SOLAR]:
                # Rule 0: curtail_solar should be less than or equal to renewable_generation - wind_generation, or zero if the former is negative.
                def curtailment_rule(model, t):
                    # Add bounds checking for renewable_generation and wind_generation access
                    renewable_valid = validValue(renewable_generation, t)
                    wind_valid = validValue(wind_generation, t)
                    
                    if not wind_valid or not renewable_valid or renewable_generation[t]-wind_generation[t] < 0:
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
            # Maximum grid charge peak constraint (KWContract), keep constant when reaching max
            # if not fixedkWcontract:
            model.grid_charge_peak_con = pyo.ConstraintList()
            for t in timesteps:
                renewable_gen_temp = 0
                # Add bounds checking for renewable_generation access
                if validValue(renewable_generation, t):
                    renewable_gen_temp = renewable_generation[t]
                model.grid_charge_peak_con.add(
                    model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp) <= model.grid_charge_peak)
            
            if kWmaxweighted:
                gewogen_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kWmaxgewogen')
                weigh_filepath = os.path.join(gewogen_folder, f"table_kWmaxgewogen.csv")
                factors = pd.read_csv(weigh_filepath, sep = ';', index_col = 'period')

                holiday_filepath = os.path.join(gewogen_folder, f"holidays.csv")
                holidays = pd.read_csv(holiday_filepath, sep = ';', header = 0, parse_dates=['Holidays'])

                time_series_dates = time_series.date

            # Maximum grid charge peak constraint for KWmax costs
            if transportCostType == 'week':
                model.grid_weekly_charge_peak_con = pyo.ConstraintList()
                for w in range(weekly_intervals_count):
                    for t in weekly_intervals[w]:
                        renewable_gen_temp = 0
                        if kWmaxweighted:
                            month = time_series[t].month
                            if time_series[t].dayofweek == 5 or time_series[t].dayofweek == 6:
                                month = 13
                            if time_series_dates[t] in holidays['Holidays'].values:
                                month = 13
                            weight = factors.loc[month].iloc[time_series[t].hour]
                        # Add bounds checking for renewable_generation access
                        if validValue(renewable_generation, t):
                            renewable_gen_temp = renewable_generation[t]
                        # The charge peak can never cross the chosen charge peak
                        if kWmaxweighted:
                            model.grid_weekly_charge_peak_con.add(
                                (model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp))*weight <= model.grid_weekly_charge_peak[w])
                        else:
                            model.grid_weekly_charge_peak_con.add(
                                model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp) <= model.grid_weekly_charge_peak[w])
                        
            if transportCostType == 'month':
                model.grid_monthly_charge_peak_con = pyo.ConstraintList()
                for w in range(monthly_intervals_count):
                    for t in monthly_intervals[w]:
                        renewable_gen_temp = 0
                        if kWmaxweighted:
                            month = time_series[t].month
                            if time_series[t].dayofweek == 5 or time_series[t].dayofweek == 6:
                                month = 13
                            if time_series.date[t] in holidays['Holidays'].values:
                                month = 13
                            weight = factors.loc[month].iloc[time_series[t].hour]
                        # Add bounds checking for renewable_generation access
                        if validValue(renewable_generation, t):
                            renewable_gen_temp = renewable_generation[t]
                        # The charge peak can never cross the chosen charge peak
                        if kWmaxweighted:
                            model.grid_monthly_charge_peak_con.add(
                                (model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp))*weight <= model.grid_monthly_charge_peak[w])
                        else:
                            model.grid_monthly_charge_peak_con.add(
                                model.charge_i[t] + model.charge_c[t] - max(0, renewable_gen_temp) <= model.grid_monthly_charge_peak[w])
                        

            return model
        except Exception as e:
            print(f"General exception: {e}")
            return None

    def solve_model(self, model, solverName, power_output, max_soc):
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

        print("---Solving model for power:", power_output, " MW, and energy: ", max_soc, " MWh")
        results = None
        if solverName == "gurobi":
            solver = pyo.SolverFactory('gurobi')

            # https://www.gurobi.com/documentation/current/refman/parameters.html
            # Adjust the MIP gap tolerance (lower values can lead to longer solve times but better solutions)
            # solver.options['MIPGap'] = 0.01
            # Set the number of threads to utilize (adjust based on your CPU cores)
            # solver.options['Threads'] = 1
            # solver.options['NodeMethod'] = 2  # Node method: 2 for concurrent, 1 for barrier (experiment with this)
            # solver.options['TimeLimit'] = 300  # Set a time limit in seconds for the solver to terminate (adjust as needed)
            # solver.options['Presolve'] = 2  # Presolve level: 2 for aggressive presolve (can reduce problem size)
            # solver.options['Cuts'] = 3  # Cut generation: 3 for aggressive cut generation (can help in finding solutions faster)
            # solver.options['Heuristics'] = 0.8  # Heuristic optimization: 0.8 for moderate use of heuristics
            # solver.options['MIPFocus'] = 1  # MIP focus: 1 for balanced focus between finding feasible and optimal solutions
            solver.options['InfUnbdInfo'] = 1
            solver.options['LogToConsole'] = 1

            results = solver.solve(model, tee=True)  # set True for debugging

        elif solverName == "CBC online":
            solver_manager = SolverManagerFactory('neos')
            if solver_manager is not None:
                results = solver_manager.solve(model, opt='cbc')
        else:
            print("---Solver not found")
            return None

        if results is not None:
            if (results.solver.status == pyo.SolverStatus.ok) and (results.solver.termination_condition == pyo.TerminationCondition.optimal):
                # Do something with the results
                print("---Optimal solution found")
                self.run_status = "Processing model"

                return results.solver
            elif results.solver.termination_condition == pyo.TerminationCondition.infeasible:
                # Do something when the model is infeasible
                print("---No feasible solution found")
                self.run_status = "Solving not possible"
                return None
            else:
                # Handle other termination conditions
                print(f"---Solver terminated with condition {results.solver.termination_condition}")
                self.run_status = "Solving not possible"
                return None

    def start_computation(self, solver, timesteps, price_i_take, price_i_feed, time_series, price_c, volume_c, renewable_generation, solar_generation, wind_generation, 
                          windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, bess_ratio, transportCostType, fixedkWcontract, kWfixedvalue, kWmaxweighted, charge_cost, discharge_cost, 
                          curtailment_cost, weekly_intervals, weekly_intervals_count, monthly_intervals, monthly_intervals_count, KWcontract_costs, KWmax_costs, 
                          vastrecht, grid_connection, taskId, tckWh_cost):
        print("//////////////////////////////////////////////////////////////////////////")
        print("---Starting computation for task: ", taskId)
        self.run_status = "Starting computation"

        if self.stop_flag:
            return None

        max_soc = power_output / bess_ratio

        modelDefined = self.define_model(
            timesteps, price_i_take, price_i_feed, price_c, volume_c,
            windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc, transportCostType, fixedkWcontract, kWfixedvalue, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, monthly_intervals_count, KWcontract_costs, KWmax_costs, vastrecht, grid_connection, renewable_generation, tckWh_cost)

        if self.stop_flag:
            return None

        modelConstrained = self.define_constraints(
            modelDefined, timesteps, price_c, volume_c, price_i_take, price_i_feed, time_series, renewable_generation,
            wind_generation, windSolarChecked, imbalanceCongestionChecked, efficiency, power_output, max_soc, transportCostType, kWmaxweighted,
            weekly_intervals, weekly_intervals_count, monthly_intervals, monthly_intervals_count, grid_connection)

        if self.stop_flag:
            return None

        solver_result = self.solve_model(modelConstrained, solver, power_output, max_soc)

        return solver_result, modelConstrained

    def get_run_status(self):
        return self.run_status

    def stop(self):
        self.stop_flag = True
