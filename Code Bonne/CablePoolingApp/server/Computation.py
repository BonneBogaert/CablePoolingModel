import pyomo.environ as pyo

class Computation:
    def __init__(self):
        self.run_status = ""
        self.stop_flag = False
        self.MAX_POWER = 200 #50 MWh/PTU, 200MW max aansluiting
        self.PTU_DIVISOR = 4
    
    def define_model(self, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, max_soc, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs):     
        try:
            print("---Defining model...")
            self.run_status = "Defining model"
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
                        
            # Define objective function
            def objective_rule(model):
                # Initialize your sum accumulator
                total = 0

                # Iterate through each time step
                for t in timesteps:
                    if price_c[t] is not None and volume_c[t] is not None:
                        total += (
                            price_i_discharge[t] * efficiency * model.discharge_i[t]
                            - price_i_charge[t] * efficiency * model.charge_i[t]
                            - charge_cost * model.charge_i[t]
                            - discharge_cost * model.discharge_i[t]
                            + price_c[t] * efficiency * model.discharge_c[t]
                            - price_c[t] * efficiency * model.charge_c[t]
                            - charge_cost * model.charge_c[t]
                            - discharge_cost * model.discharge_c[t]
                            - curtailment_cost * model.curtail_renewable[t]
                        )/self.PTU_DIVISOR
                    else:
                        total += (
                            price_i_discharge[t] * efficiency * model.discharge_i[t]
                            - price_i_charge[t] * efficiency * model.charge_i[t]
                            - charge_cost * model.charge_i[t]
                            - discharge_cost * model.discharge_i[t]
                            - curtailment_cost * model.curtail_renewable[t]
                        )/self.PTU_DIVISOR

                # Add other components
                total -= model.grid_charge_peak * KWcontract_costs * MWTOKW_MULTIPLIER 
                total -= sum(model.grid_max_charge_peak[w] * KWmax_costs * MWTOKW_MULTIPLIER for w in range(weekly_intervals_count))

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
    
    def define_constraints(self, model, timesteps, price_c, volume_c, renewable_generation, efficiency, power_output, max_soc, weekly_intervals, weekly_intervals_count):
        print("---Defining constraints...")
        
        self.run_status = "Defining constraints"
        # Define model constraints
        # Define constraints
        model.charge_discharge_con = pyo.ConstraintList()
        for t in timesteps:
            # Charging and discharging on both markets cannot occur simultaneously
            model.charge_discharge_con.add(model.charge_i[t] + model.discharge_i[t] <= power_output)    
            model.charge_discharge_con.add(model.charge_c[t] + model.discharge_c[t] <= power_output)

            # trading on one market per interval
            model.charge_discharge_con.add(
                model.charge_i[t] + model.discharge_i[t] + model.charge_c[t] + model.discharge_c[t] <= power_output)

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(
                model.discharge_i[t] + model.discharge_c[t] + renewable_generation[t] - model.curtail_renewable[t] <= self.MAX_POWER)           

            # Combined charge and discharge rates at both markets must be respected
            if price_c[t] is None:
                model.charge_discharge_con.add(model.discharge_i[t] + renewable_generation[t] - model.curtail_renewable[t] <= self.MAX_POWER)

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(model.charge_i[t] + model.charge_c[t] <= power_output)
            model.charge_discharge_con.add(model.discharge_i[t] + model.discharge_c[t] <= power_output) 

            # Charge rate on Price C market cannot exceed Volume C (when Volume C is positive)
            if volume_c[t] is not None and volume_c[t] > 0:
                model.charge_discharge_con.add(model.charge_c[t] <= volume_c[t])

            # Discharge rate on Price C market cannot exceed Volume C (when Volume C is negative)
            if volume_c[t] is not None and volume_c[t] < 0:
                model.charge_discharge_con.add(model.discharge_c[t] <= abs(volume_c[t]))
                
        def soc_rule(model, t):
            if t == timesteps[0]:
                return model.soc[t] == 50 #max_soc/2 #50% of max_soc 56 MWh
            else:
                if price_c[t] is not None and volume_c[t] is not None:
                    return model.soc[t] == (model.soc[t-1] + 
                                            (efficiency * model.charge_i[t] + efficiency * model.charge_c[t] - 
                                             efficiency * model.discharge_i[t] - efficiency * model.discharge_c[t])/self.PTU_DIVISOR)
                else:
                    return model.soc[t] == (model.soc[t-1] + 
                                            (efficiency * model.charge_i[t] - 
                                             efficiency * model.discharge_i[t])/self.PTU_DIVISOR)
                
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
                model.grid_max_charge_peak_con.add(model.charge_i[t] + model.charge_c[t] - renewable_generation[t] <= model.grid_max_charge_peak[w])
                
        return model 

    def solve_model(self, model, solver):
        print("---Solving model...")
        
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
            
            self.run_status = "Processing model"
            
            print("---solver time: ", results.solver.time)
            
            return results.solver
        else:
            print("---Solver not found")
            return None
                
    def start_computation(self, solver, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, 
                          renewable_generation, efficiency, power_output, Bess_value, 
                          charge_cost, discharge_cost, curtailment_cost, weekly_intervals, weekly_intervals_count, KWcontract_costs, KWmax_costs, taskId, testScenario=None):
        print("/////////////////////////////////////////////////////////////////////////////")
        print("---Starting computation for task: ", taskId)      
        self.run_status = "Starting computation..."
                
        if self.stop_flag:
            return None
        
        finalKWMax_cost = KWmax_costs
        finalKWContract_cost = KWcontract_costs        
        finalEfficiency = efficiency        
        finalPowerOutput = power_output
        finalSliderValue = Bess_value
        
        try:
            if testScenario is not None and 'id' in testScenario:
                if testScenario['id'] == 99:
                    if 'kwmax' in testScenario and 'kwcontract' in testScenario and testScenario['kwmax'] is not None and testScenario['kwcontract'] is not None:
                        finalKWMax_cost = float(testScenario['kwmax'])
                        finalKWContract_cost = float(testScenario['kwcontract'])
                        
                elif testScenario['id'] == 88:
                    if 'power_output' in testScenario and testScenario['power_output'] is not None and 'slider_value' in testScenario and testScenario['slider_value'] is not None:
                        finalPowerOutput = float(testScenario['power_output'])
                        finalSliderValue = float(testScenario['slider_value'])               
                        
                elif testScenario['id'] == 77:
                    if 'efficiency' in testScenario and testScenario['efficiency'] is not None:
                        finalEfficiency = float(testScenario['efficiency'])
        except ValueError as e:
            print(f"Exception: {e}")
            return None
                    
        max_soc = finalPowerOutput / finalSliderValue
                
        modelDefined = self.define_model(
            timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
            finalEfficiency, max_soc, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, finalKWContract_cost, finalKWMax_cost)
        
        if self.stop_flag:
            return None
        
        modelConstrained = self.define_constraints(
            modelDefined, timesteps, price_c, volume_c, renewable_generation, 
            finalEfficiency, finalPowerOutput, max_soc, 
            weekly_intervals, weekly_intervals_count)
        
        if self.stop_flag:
            return None
        
        solver_result = self.solve_model(modelConstrained, solver)
        
        return solver_result, modelConstrained
            
    def get_run_status(self):
        return self.run_status

    def stop(self):
        self.stop_flag = True