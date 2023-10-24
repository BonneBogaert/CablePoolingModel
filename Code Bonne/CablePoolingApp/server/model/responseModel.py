from Utils import validValue


class responseModel:
    def __init__(self, solver_results, modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost, windSolarChecked, imbalanceCongestionChecked, price_c,
                 price_i_charge, price_i_discharge, volume_c, KWcontract_costs, KWmax_costs, vastrecht, weekly_intervals_count, grid_connection,
                 sliderValue, yearDataset, renewable_generation, solar_generation, wind_generation, solver, power_output, tot_cycles, label):

        self.solver_status = solver_results.status
        self.solver_time = solver_results.time

        # Extract model variables
        self.model_variables = self.compute_model_variables(modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost,
                                                            price_c, price_i_charge, price_i_discharge, volume_c, KWcontract_costs, KWmax_costs, vastrecht, weekly_intervals_count)

        # Extract inputs
        self.inputs = {
            "efficiency": efficiency,
            "power_output": power_output,
            "charge_cost": charge_cost,
            "discharge_cost": discharge_cost,
            "curtailment_cost": curtailment_cost,
            "KWcontract_costs": KWcontract_costs,
            "KWmax_costs": KWmax_costs,
            "vastrecht": vastrecht,
            "grid_connection": grid_connection,
            "Bess_value": sliderValue,
            "tot_cycles": tot_cycles,

            "yearDataset": yearDataset,
            "label": label,
            "windSolarChecked": windSolarChecked,
            "imbalanceCongestionChecked": imbalanceCongestionChecked,
        }

        self.dataset = {
            "timesteps": timesteps,
            "price_i_charge": price_i_charge,
            "price_i_discharge": price_i_discharge,
            "price_c": price_c,
            "volume_c": volume_c,
            "renewable_generation": renewable_generation,
            "solar_generation": solar_generation,
            "wind_generation": wind_generation,
        }

        # Extract solver
        self.solver = solver

    def compute_model_variables(self, modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge, volume_c, KWcontract_costs, KWmax_costs, vastrecht, weekly_intervals_count):
        PTU_DIVISOR = 4

        def calculate_Income_Price_C(price_c, efficiency, modelConstrained, t, volume_c):
            try:
                return ((price_c[t] * efficiency * modelConstrained.discharge_c[t].value -
                        price_c[t] * efficiency * modelConstrained.charge_c[t].value) / PTU_DIVISOR) \
                    if validValue(price_c, t) and validValue(volume_c, t) else None
            except Exception as e:
                print("Error in calculate_Income_Price_C")
                print(e)
                return None

        def calculate_Income_Price_I(price_i_discharge, efficiency, modelConstrained, t, price_i_charge):
            try:
                return ((price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value -
                        price_i_charge[t] * efficiency * modelConstrained.charge_i[t].value) / PTU_DIVISOR) \
                    if validValue(price_i_charge, t) and validValue(price_i_discharge, t) else None
            except Exception as e:
                print("Error in calculate_Income_Price_I")
                print(e)
                return None

        def calculate_Profit_notc(price_i_discharge, efficiency, modelConstrained, t, price_i_charge,
                                  charge_cost, discharge_cost, price_c, volume_c, curtailment_cost):
            try:
                return ((price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value -
                        price_i_charge[t] * efficiency * modelConstrained.charge_i[t].value -
                        charge_cost * modelConstrained.charge_i[t].value -
                        discharge_cost * modelConstrained.discharge_i[t].value
                        if validValue(price_i_charge, t) and validValue(price_i_discharge, t) else 0) +

                        ((price_c[t] * efficiency * modelConstrained.discharge_c[t].value -
                          price_c[t] * efficiency * modelConstrained.charge_c[t].value -
                          charge_cost * modelConstrained.charge_c[t].value -
                          discharge_cost * modelConstrained.discharge_c[t].value)
                        if validValue(price_c, t) and validValue(volume_c, t) else 0)
                        - curtailment_cost * modelConstrained.curtail_solar[t].value) / PTU_DIVISOR
            except Exception as e:
                print("Error in calculate_Profit_notc")
                print(e)
                return None

        def calculate_Revenue(price_i_discharge, efficiency, modelConstrained, t, price_i_charge, price_c, volume_c):
            try:
                return ((price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value -
                        price_i_charge[t] * efficiency * modelConstrained.charge_i[t].value
                        if validValue(price_i_charge, t) and validValue(price_i_discharge, t) else 0) +

                        ((price_c[t] * efficiency * modelConstrained.discharge_c[t].value -
                          price_c[t] * efficiency * modelConstrained.charge_c[t].value)
                        if validValue(price_c, t) and validValue(volume_c, t) else 0)) / PTU_DIVISOR
            except Exception as e:
                print("Error in calculate_Revenue")
                print(e)
                return None

        model_vars = None
        try:
            model_vars = {
                "charge_i": [modelConstrained.charge_i[i].value for i in range(len(modelConstrained.charge_i))],
                "discharge_i": [modelConstrained.discharge_i[i].value for i in range(len(modelConstrained.discharge_i))],
                "charge_c": [modelConstrained.charge_c[i].value for i in range(len(modelConstrained.charge_c))],
                "discharge_c": [modelConstrained.discharge_c[i].value for i in range(len(modelConstrained.discharge_c))],
                "soc": [modelConstrained.soc[i].value for i in range(len(modelConstrained.soc))],
                "curtail_solar": [modelConstrained.curtail_solar[i].value for i in range(len(modelConstrained.curtail_solar))],
                "grid_charge_peak": modelConstrained.grid_charge_peak.value,
                "grid_max_charge_peak": [modelConstrained.grid_max_charge_peak[i].value for i in
                                         range(len(modelConstrained.grid_max_charge_peak))],
                'Income_Price_C': [calculate_Income_Price_C(price_c, efficiency, modelConstrained, t, volume_c)
                                   for t in timesteps],
                'Income_Price_I': [calculate_Income_Price_I(price_i_discharge, efficiency, modelConstrained, t, price_i_charge)
                                   for t in timesteps],
                'Profit_notc': [calculate_Profit_notc(price_i_discharge, efficiency, modelConstrained, t, price_i_charge,
                                                      charge_cost, discharge_cost, price_c, volume_c, curtailment_cost)
                                for t in timesteps],
                'Revenue': [calculate_Revenue(price_i_discharge, efficiency, modelConstrained, t, price_i_charge, price_c, volume_c)
                            for t in timesteps]
            }
        except Exception as e:
            print("Error in compute_model_variables")
            print(e)
        return model_vars

    def to_dict(self):
        return {
            "solver_status": self.solver_status,
            "solver_time": self.solver_time,
            "model_variables": self.model_variables,
            "inputs": self.inputs,
            "dataset": self.dataset,
            "solver": self.solver
        }
