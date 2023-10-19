//This is all the input data that you send to the backend to process

class requestModel {
  constructor(data) {
    this.yearDataset = data.YearDataset;

    this.timesteps = data.timesteps;
    this.price_i_charge = data.price_i_charge;
    this.price_i_discharge = data.price_i_discharge;
    this.price_c = data.price_c;
    this.volume_c = data.volume_c;
    this.renewable_generation = data.renewable_generation;
    this.solar_generation = data.solar_generation;
    this.wind_generation = data.wind_generation;
    this.weekly_intervals_int = data.weekly_intervals_int;

    this.efficiency = data.finalEntries[0];
    this.power_output = data.finalEntries[1];
    this.charge_cost = data.finalEntries[2];
    this.discharge_cost = data.finalEntries[3];
    this.curtailment_cost = data.finalEntries[4];
    this.kwcontract_costs = data.finalEntries[5];
    this.kwmax_costs = data.finalEntries[6];
    this.vastrecht = data.finalEntries[7];
    this.tot_cycles = data.finalEntries[8];
    this.grid_connection = data.finalEntries[9];

    this.bess_cvalue = data.bess_cvalue;
    this.solver = data.solver;
    this.scenarios = data.scenarios;
    this.windSolarChecked = data.windSolarChecked;
    this.imbalanceCongestionChecked = data.imbalanceCongestionChecked;
  }
}

export default requestModel;
