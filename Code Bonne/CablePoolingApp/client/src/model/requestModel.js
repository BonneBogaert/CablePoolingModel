//This is all the input data that you send to the backend to process

class requestModel {
  constructor(data) {
    this.yearDataset = data.YearDataset;
    this.timesteps = data.timesteps;
    this.priceICharge = data.priceICharge;
    this.priceIDischarge = data.priceIDischarge;
    this.priceC = data.priceC;
    this.volumeC = data.volumeC;
    this.renewableGeneration = data.renewableGeneration;
    this.solarGeneration = data.solarGeneration;
    this.weeklyIntervals = data.weeklyIntervals;

    this.efficiency = data.finalEntries[0];
    this.power_output = data.finalEntries[1];
    this.charge_cost = data.finalEntries[2];
    this.discharge_cost = data.finalEntries[3];
    this.curtailment_cost = data.finalEntries[4];
    this.kwcontract_costs = data.finalEntries[5];
    this.kwmax_costs = data.finalEntries[6];
    this.fixedcharge = data.finalEntries[7];
    this.tot_cycles = data.finalEntries[8];
    this.net_connection = data.finalEntries[9];

    this.bess_cvalue = data.bess_cvalue;
    this.solver = data.solver;
    this.scenarios = data.scenarios;
  }
}

export default requestModel;
