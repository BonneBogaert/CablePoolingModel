class responseModel:
    def __init__(self, solver_results, modelConstrained, timesteps, efficiency, payload, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge, volume_c, label, KWcontract_costs, KWmax_costs, fixedcharge, weekly_intervals_count):
        self.solver_status = solver_results.status
        self.solver_time = solver_results.time
        self.model_variables = self.compute_model_variables(modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost,
                                                            price_c, price_i_charge, price_i_discharge, volume_c, KWcontract_costs, KWmax_costs, fixedcharge, weekly_intervals_count)
        self.payload = payload
        self.label = label

    def compute_model_variables(self, modelConstrained, timesteps, efficiency, charge_cost, discharge_cost, curtailment_cost, price_c, price_i_charge, price_i_discharge, volume_c, KWcontract_costs, KWmax_costs, fixedcharge, weekly_intervals_count):
        PTU_DIVISOR = 4

        model_vars = {
            "charge_i": [modelConstrained.charge_i[i].value for i in range(len(modelConstrained.charge_i))],
            "discharge_i": [modelConstrained.discharge_i[i].value for i in range(len(modelConstrained.discharge_i))],
            "charge_c": [modelConstrained.charge_c[i].value for i in range(len(modelConstrained.charge_c))],
            "discharge_c": [modelConstrained.discharge_c[i].value for i in range(len(modelConstrained.discharge_c))],
            "soc": [modelConstrained.soc[i].value for i in range(len(modelConstrained.soc))],
            "curtail_renewable": [modelConstrained.curtail_renewable[i].value for i in range(len(modelConstrained.curtail_renewable))],
            "grid_charge_peak": modelConstrained.grid_charge_peak.value,
            "grid_max_charge_peak": [modelConstrained.grid_max_charge_peak[i].value for i in range(len(modelConstrained.grid_max_charge_peak))],
            'Income_Price_C': [
                (price_c[t] * efficiency * modelConstrained.discharge_c[t].value -
                 price_c[t] * efficiency * modelConstrained.charge_c[t].value)/PTU_DIVISOR
                if price_c[t] is not None and volume_c[t] is not None
                else None
                for t in timesteps
            ],
            'Income_Price_I': [
                (price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value
                 - price_i_charge[t] * efficiency * modelConstrained.charge_i[t].value)/PTU_DIVISOR
                for t in timesteps
            ],
            'Profit_notc': [  # profit without Transport costs
                (price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value
                 - price_i_charge[t] * efficiency * \
                 modelConstrained.charge_i[t].value
                 - charge_cost * modelConstrained.charge_i[t].value
                 - discharge_cost * modelConstrained.discharge_i[t].value
                 + (price_c[t] * efficiency * modelConstrained.discharge_c[t].value - price_c[t] * efficiency * modelConstrained.charge_c[t].value
                    - charge_cost * modelConstrained.charge_c[t].value - discharge_cost * modelConstrained.discharge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None)
                 - curtailment_cost * modelConstrained.curtail_renewable[t].value)/PTU_DIVISOR
                if price_c[t] is not None and volume_c[t] is not None
                else (
                    price_i_discharge[t] * efficiency * \
                    modelConstrained.discharge_i[t].value
                    - price_i_charge[t] * efficiency * \
                    modelConstrained.charge_i[t].value
                    - charge_cost * modelConstrained.charge_i[t].value
                    - discharge_cost * modelConstrained.discharge_i[t].value
                    - curtailment_cost * \
                    modelConstrained.curtail_renewable[t].value
                )/PTU_DIVISOR
                for t in timesteps
            ],
            'Revenue': [
                (price_i_discharge[t] * efficiency * modelConstrained.discharge_i[t].value
                 - price_i_charge[t] * efficiency * \
                 modelConstrained.charge_i[t].value
                 + (price_c[t] * efficiency * modelConstrained.discharge_c[t].value - price_c[t] * efficiency * modelConstrained.charge_c[t].value) * (price_c[t] is not None and volume_c[t] is not None))/PTU_DIVISOR
                if price_c[t] is not None and volume_c[t] is not None
                else (
                    price_i_discharge[t] * efficiency * \
                    modelConstrained.discharge_i[t].value
                    - price_i_charge[t] * efficiency * \
                    modelConstrained.charge_i[t].value
                )/PTU_DIVISOR
                for t in timesteps
            ]
        }
        return model_vars

    def to_dict(self):
        return {
            "solver_status": self.solver_status,
            "solver_time": self.solver_time,
            "model_variables": self.model_variables,
            "payload": self.payload,
            "label": self.label
        }
