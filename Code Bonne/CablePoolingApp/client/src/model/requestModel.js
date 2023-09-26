//This is all the input data that you send to the backend to process

class requestModel {
    constructor(data) {
      this.YearDataset = data.YearDataset;
      this.timesteps = data.timesteps;
      this.priceICharge = data.priceICharge;
      this.priceIDischarge = data.priceIDischarge;
      this.priceC = data.priceC;
      this.volumeC = data.volumeC;
      this.renewableGeneration = data.renewableGeneration;
      this.solarGeneration = data.solarGeneration;
      this.weeklyIntervals = data.weeklyIntervals;

      this.efficiency = data.finalEntries[0];
      this.charge_rate = data.finalEntries[1];
      this.discharge_rate = data.finalEntries[2];      
      this.charge_cost = data.finalEntries[3];
      this.discharge_cost = data.finalEntries[4];
      this.curtailment_cost = data.finalEntries[5];      
      this.kwcontract_costs = data.finalEntries[6];
      this.kwmax_costs = data.finalEntries[7];
      this.vastrecht = data.finalEntries[8];
      
      this.bess_cvalue = data.bess_cvalue;
      this.solver = data.solver;
      this.scenarios = data.scenarios;
    }
}

export default requestModel;
  