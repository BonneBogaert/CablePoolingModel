import pyomo.environ as pyo

class Computation:
    def __init__(self):
        self.run_status = ""
        self.stop_flag = False
    
    def define_model(self, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, max_soc, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, testScenario=None):
        print("Defining model...")
        
        self.run_status = "defining model"
        # Define the Pyomo model
        model = pyo.ConcreteModel()
        
        # Define decision variables
        model.charge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.discharge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.charge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.discharge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.curtail_renewable = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.soc = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(0, max_soc))
        model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals) #The maximum amount of electricity charged from the grid at one PTU for the entire year. 
        model.grid_max_charge_peak = pyo.Var(range(weekly_intervals_count), within=pyo.NonNegativeReals) #The maximum amount of electricity charged from the grid at one PTU every week.

        MWTOKW_MULTIPLIER = 1000
        ENERGYTOPOWER = 4
        
        finalKWMax_cost = KWmax_costs
        finalKWContract_cost = KWcontract_costs

        if testScenario is not None and 'id' in testScenario and testScenario['id'] == 99:
            if 'kwmax' in testScenario and 'kwcontract' in testScenario:
                print("Using test scenario: ", testScenario)
                finalKWMax_cost = testScenario['kwmax']
                finalKWContract_cost = testScenario['kwcontract']
        
        # Define objective function
        def objective_rule(model):
            return (
                sum(
                    (price_i_discharge[t] * efficiency * model.discharge_i[t]
                    - price_i_charge[t] * efficiency * model.charge_i[t]
                    - charge_cost * model.charge_i[t])/ENERGYTOPOWER if price_c[t] is not None and volume_c[t] is not None 
                    else
                        (price_i_discharge[t] * efficiency * model.discharge_i[t]
                        - price_i_charge[t] * efficiency * model.charge_i[t]
                        - charge_cost * model.charge_i[t]
                        - discharge_cost * model.discharge_i[t]
                        - curtailment_cost * model.curtail_renewable[t])/ENERGYTOPOWER
                    for t in timesteps
                )
                - model.grid_charge_peak * finalKWContract_cost * MWTOKW_MULTIPLIER
                - sum(model.grid_max_charge_peak[w] * finalKWMax_cost * MWTOKW_MULTIPLIER for w in range(weekly_intervals_count))
            )

        model.obj = pyo.Objective(rule=objective_rule, sense=pyo.maximize)
        
        return model
        
    def define_constraints(self, model, timesteps, price_c, volume_c, renewable_generation, efficiency, charge_rate, discharge_rate, max_soc, weekly_intervals, weekly_intervals_count):
        print("Defining constraints...")
        
        self.run_status = "defining constraints"
        # Define model constraints
        # Define constraints
        model.charge_discharge_con = pyo.ConstraintList()
        for t in timesteps:
            # Charging and discharging on both markets cannot occur simultaneously
            model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] <= charge_rate)            
            model.charge_discharge_con.add(model.charge_c[t] + model.discharge_c[t] <= charge_rate)

            # trading on one market per interval
            model.charge_discharge_con.add(
                model.charge_i[t] + model.discharge_i[t] + model.charge_c[t] + model.discharge_c[t] <= charge_rate
            )

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(
                model.discharge_i[t] + model.discharge_c[t] + renewable_generation[t] - model.curtail_renewable[t] <= 200
            )
            
            #50 MWh/PTU, 200MW max aansluiting

            # Combined charge and discharge rates at both markets must be respected
            if price_c[t] is None:
                model.charge_discharge_con.add(
                    model.discharge_i[t] + renewable_generation[t] - model.curtail_renewable[t] <= 200
                )

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(
                model.charge_i[t] + model.charge_c[t] <= charge_rate
            )
            model.charge_discharge_con.add(
                model.discharge_i[t] + model.discharge_c[t] <= discharge_rate
            )

            # Charge rate on Price C market cannot exceed Volume C (when Volume C is positive)
            if volume_c[t] is not None and volume_c[t] > 0:
                model.charge_discharge_con.add(
                    model.charge_c[t] <= volume_c[t]
                )

            # Discharge rate on Price C market cannot exceed Volume C (when Volume C is negative)
            if volume_c[t] is not None and volume_c[t] < 0:
                model.charge_discharge_con.add(
                    model.discharge_c[t] <= abs(volume_c[t])
                )

        def soc_rule(model, t):
            if t == timesteps[0]:
                return model.soc[t] == max_soc/2 #50% of max_soc 56 MW
            else:
                charge_i_efficiency =    efficiency * model.charge_i[t]
                charge_c_efficiency =    efficiency * model.charge_c[t]    if price_c[t] is not None and volume_c[t] is not None else 0
                discharge_i_efficiency = efficiency * model.discharge_i[t]
                discharge_c_efficiency = efficiency * model.discharge_c[t] if price_c[t] is not None and volume_c[t] is not None else 0

                return model.soc[t] == (
                    model.soc[t - 1]
                    + charge_i_efficiency + charge_c_efficiency
                    - discharge_i_efficiency - discharge_c_efficiency
                )
                
        model.soc_con = pyo.Constraint(timesteps, rule=soc_rule)

        model.max_soc_con = pyo.ConstraintList()
        for t in timesteps:
            model.max_soc_con.add(model.soc[t] <= max_soc)

        model.min_soc_con = pyo.ConstraintList()
        for t in timesteps:
            model.min_soc_con.add(model.soc[t] >= 0)

        # Maximum grid charge peak constraint
        model.grid_charge_peak_con = pyo.Constraint(timesteps, rule=lambda model, t: model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_charge_peak)

        # Maximum grid charge peak constraint for KWmax costs
        model.grid_max_charge_peak_con = pyo.ConstraintList()
        for w in range(weekly_intervals_count):
            for t in weekly_intervals[w]:
                model.grid_max_charge_peak_con.add(
                    model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_max_charge_peak[w]
                )
                
        return model        

    def solve_model(self, model, solver):
        print("Solving model...")
        
        self.run_status = "solving model"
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
            solver.options['MIPGap'] = 0.01  # Adjust the MIP gap tolerance (lower values can lead to longer solve times but better solutions)
            solver.options['Threads'] = 4  # Set the number of threads to utilize (adjust based on your CPU cores)
            # solver.options['NodeMethod'] = 2  # Node method: 2 for concurrent, 1 for barrier (experiment with this)
            # solver.options['TimeLimit'] = 3600  # Set a time limit in seconds for the solver to terminate (adjust as needed)
            # solver.options['Presolve'] = 2  # Presolve level: 2 for aggressive presolve (can reduce problem size)
            # solver.options['Cuts'] = 3  # Cut generation: 3 for aggressive cut generation (can help in finding solutions faster)
            # solver.options['Heuristics'] = 0.8  # Heuristic optimization: 0.8 for moderate use of heuristics
            # solver.options['MIPFocus'] = 1  # MIP focus: 1 for balanced focus between finding feasible and optimal solutions
            
            results = solver.solve(model, tee=True)
            
            self.run_status = "processing model"
            
            print("solver time: ", results.solver.time)
            
            return results.solver
        else:
            print("Solver not found")
            return None
                
    def start_computation(self, solver, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, renewable_generation, efficiency, charge_rate, discharge_rate, Bess_value, charge_cost, discharge_cost, curtailment_cost, weekly_intervals, weekly_intervals_count, KWcontract_costs, KWmax_costs, scenarios):
        print("Starting computation...")      
        self.run_status = "starting computation"
        
        print("Starting base case scenario: ")
        
        solver_results = []
        modelsConstrained = []
        
        #Base case, no scenarios
        result, model = self.run_scenario(
            timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
            efficiency, charge_rate, discharge_rate, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, 
            weekly_intervals, renewable_generation, solver)
        
        if result is not None:
            solver_results.append(result)
            modelsConstrained.append(model)
            
        if scenarios is not None:            
            for id, scenario in enumerate(scenarios):
                try:
                    print("Starting scenario: ", id+1)
                    result, model = self.run_scenario(
                        timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
                        efficiency, charge_rate, discharge_rate, charge_cost, discharge_cost,
                        curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, 
                        weekly_intervals, renewable_generation, solver, testScenario=scenario)
                    
                    if result is not None:
                        solver_results.append(result)
                        modelsConstrained.append(model)
                        
                except Exception as e:
                    print("Error in scenario: ", scenario)
                    print(e)
                
        return solver_results, modelsConstrained
        
    def run_scenario(self, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, 
                     charge_rate, discharge_rate, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, 
                     KWcontract_costs, KWmax_costs, weekly_intervals, renewable_generation, solver, testScenario=None):
        
        max_soc = charge_rate / charge_rate  # Replace 'Bess_value' with appropriate value if needed
        
        if self.stop_flag:
            return None
        
        modelDefined = self.define_model(
            timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
            efficiency, max_soc, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs, testScenario=testScenario)
        
        if self.stop_flag:
            return None
        
        modelConstrained = self.define_constraints(
            modelDefined, timesteps, price_c, volume_c, renewable_generation, 
            efficiency, charge_rate, discharge_rate, max_soc, 
            weekly_intervals, weekly_intervals_count)
        
        if self.stop_flag:
            return None
        
        solver_result = self.solve_model(modelConstrained, solver)
        return solver_result, modelConstrained
    
    def get_run_status(self):
        return self.run_status

    def stop(self):
        self.stop_flag = True