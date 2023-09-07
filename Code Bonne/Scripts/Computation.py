
import pyomo.environ as pyo
import pandas as pd
from GUI import GUI

class Computation:
    def __init__(self):
        self.gui = GUI(self)
    
    @staticmethod
    def define_model(timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, max_soc, min_soc, charge_cost, discharge_cost, curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs):
        # Define the Pyomo model
        model = pyo.ConcreteModel()

        # Define decision variables
        model.charge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.discharge_i = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.charge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.discharge_c = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.curtail_renewable = pyo.Var(timesteps, within=pyo.NonNegativeReals)
        model.soc = pyo.Var(timesteps, within=pyo.NonNegativeReals, bounds=(min_soc, max_soc))
        model.grid_charge_peak = pyo.Var(within=pyo.NonNegativeReals)
        model.grid_max_charge_peak = pyo.Var(range(weekly_intervals_count), within=pyo.NonNegativeReals)

        # Define objective function
        #TODO: made it shorter and more readable, also fixed the Bool Linear error XXX
        def objective_rule(model):
            return (
                sum(
                    price_i_discharge[t] * efficiency * model.discharge_i[t]
                    - price_i_charge[t]  * efficiency * model.charge_i[t]
                    - charge_cost                     * model.charge_i[t]
                    - discharge_cost                  * model.discharge_i[t]
                        + (price_c[t] * efficiency * model.discharge_c[t]
                        -  price_c[t] * efficiency * model.charge_c[t]
                        -  charge_cost             * model.charge_c[t]
                        -  discharge_cost          * model.discharge_c[t]
                    ) if price_c[t] is not None and volume_c[t] is not None else 0
                    - curtailment_cost * model.curtail_renewable[t]
                    for t in timesteps
                )
                - model.grid_charge_peak * KWcontract_costs  # Add KWh costs
                - sum(model.grid_max_charge_peak[w] * KWmax_costs for w in range(weekly_intervals_count))  # Add KWmax costs
            )

        model.obj = pyo.Objective(rule=objective_rule, sense=pyo.maximize)
        
        return model
        
    @staticmethod
    def define_constraints(model, timesteps, price_c, volume_c, renewable_generation, efficiency, charge_rate, discharge_rate, max_soc, min_soc, weekly_intervals, weekly_intervals_count):
        # Define model constraints
        # Define constraints
        model.charge_discharge_con = pyo.ConstraintList()
        for t in timesteps:
            # Charging and discharging on both markets cannot occur simultaneously
            model.charge_discharge_con.add(
                model.charge_i[t] + model.discharge_i[t] <= 14
            )
            model.charge_discharge_con.add(
                model.charge_c[t] + model.discharge_c[t] <= 14
            )

            # trading on one market per interval
            model.charge_discharge_con.add(
                model.charge_i[t] + model.discharge_i[t] + model.charge_c[t] + model.discharge_c[t] <= 14
            )

            # Combined charge and discharge rates at both markets must be respected
            model.charge_discharge_con.add(
                model.discharge_i[t] + model.discharge_c[t] + renewable_generation[t] - model.curtail_renewable[t] <= 50
            )

            # Combined charge and discharge rates at both markets must be respected
            if price_c[t] is None:
                model.charge_discharge_con.add(
                    model.discharge_i[t] + renewable_generation[t] - model.curtail_renewable[t] <= 50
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
                return model.soc[t] == 50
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
            model.min_soc_con.add(model.soc[t] >= min_soc)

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
        
    @staticmethod
    def solve_model(model):
        # Solve model
        # solvers: Gurobi, CPLEX, GLPK, CBC, SCIP, BARON, PICO, IPOPT, BONMIN, Couenne
        # working solvers: Gurobi
        """* [cbcpy](https://pypi.org/project/cbcpy).
        * [cvxpy](https://github.com/cvxpy/cvxpy)
        * [CyLP](https://github.com/coin-or/CyLP),
        * [Google's or-tools](https://developers.google.com/optimization),
        * [PuLP](https://github.com/coin-or/PuLP)/[DiPPy](https://github.com/coin-or/Dip),
        * [python-mip](https://github.com/coin-or/python-mip),
        * [yaposib](https://github.com/coin-or/yaposib) """
        solver = pyo.SolverFactory('gurobi')
        solver.options['MIPGap'] = 0.01  # Adjust the MIP gap tolerance
        solver.options['Threads'] = 4 # Set the number of threads

        results = solver.solve(model, tee=True)

        print(results.solver.termination_condition)
        print(results.solver.status)
        print(results.solver.message)
        print("solver time: ", results.solver.time)
        
        return results.solver
    
    @staticmethod
    def export_model(model, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs, weekly_intervals_count):
        # Export results to Excel file
        # Export model

        # Export results to Excel file
        output_df = pd.DataFrame({
            'Charge I': [model.charge_i[t].value for t in timesteps],
            'Discharge I': [model.discharge_i[t].value for t in timesteps],
            'Charge C': [model.charge_c[t].value if price_c[t] is not None else None for t in timesteps],
            'Discharge C': [model.discharge_c[t].value if price_c[t] is not None else None for t in timesteps],
            'Curtailment Renewable': [model.curtail_renewable[t].value for t in timesteps],
            'State of Charge': [model.soc[t].value for t in timesteps],
            'Income Price C': [
                price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value
                if price_c[t] is not None and volume_c[t] is not None
                else None
                for t in timesteps
            ],
            'Income Price I': [
                price_i_discharge[t] * efficiency * model.discharge_i[t].value
                - price_i_charge[t] * efficiency * model.charge_i[t].value
                for t in timesteps
            ],
            'Profit': [
                price_i_discharge[t] * efficiency * model.discharge_i[t].value
                - price_i_charge[t] * efficiency * model.charge_i[t].value
                - charge_cost * model.charge_i[t].value
                - discharge_cost * model.discharge_i[t].value
                + (price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value
                - charge_cost * model.charge_c[t].value - discharge_cost * model.discharge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None)
                - curtailment_cost * model.curtail_renewable[t].value
                if price_c[t] is not None and volume_c[t] is not None
                else (
                    price_i_discharge[t] * efficiency * model.discharge_i[t].value
                    - price_i_charge[t] * efficiency * model.charge_i[t].value
                    - charge_cost * model.charge_i[t].value
                    - discharge_cost * model.discharge_i[t].value
                    - curtailment_cost * model.curtail_renewable[t].value
                )
                for t in timesteps
            ],
            'Revenue': [
                price_i_discharge[t] * efficiency * model.discharge_i[t].value
                - price_i_charge[t] * efficiency * model.charge_i[t].value
                + (price_c[t] * efficiency * model.discharge_c[t].value - price_c[t] * efficiency * model.charge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None)
                if price_c[t] is not None and volume_c[t] is not None
                else (
                    price_i_discharge[t] * efficiency * model.discharge_i[t].value
                    - price_i_charge[t] * efficiency * model.charge_i[t].value
                )
                for t in timesteps
            ]
        })
        output_df.to_excel('VentolinesWMW_output.xlsx', index=False)  
        
        #self.gui.print_endtime() 
        
    def start_computation(self, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, renewable_generation, efficiency, charge_rate, discharge_rate, max_soc, min_soc, charge_cost, discharge_cost, curtailment_cost, weekly_intervals, weekly_intervals_count, KWcontract_costs, KWmax_costs):
        modelDefined = self.define_model(
            timesteps, price_i_charge, price_i_discharge, price_c, volume_c,
            efficiency, max_soc, min_soc, charge_cost, discharge_cost,
            curtailment_cost, weekly_intervals_count, KWcontract_costs, KWmax_costs
        )
        
        modelConstrained = self.define_constraints(
            modelDefined, timesteps, price_c, volume_c, renewable_generation, 
            efficiency, charge_rate, discharge_rate, max_soc, min_soc, 
            weekly_intervals, weekly_intervals_count
        )
        
        solver_results = self.solve_model(modelConstrained)
        self.export_model(modelConstrained, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs, weekly_intervals_count)
        
        return [solver_results, modelConstrained, timesteps, price_i_charge, price_i_discharge, price_c, volume_c, efficiency, charge_cost, discharge_cost, curtailment_cost, KWcontract_costs, KWmax_costs, weekly_intervals_count]