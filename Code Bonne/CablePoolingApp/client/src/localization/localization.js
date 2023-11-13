export const localization = {
  //--------------------HEADER LOCALES-------------------------
  title: "Cable Pooling Dashboard",
  serverstatus: "Server status: ",
  VersionPre: "Version: ",
  Version: "1.5",
  author: " by Bonne Bogaert",
  closeButton: "✖",

  //------INPUT TAB LOCALES------------------------------------
  //------BATTERY PARAMETERS LOCALES------
  batteryparams1: "Efficiency (%) (Single trip)",
  batteryparams2: "Power output (MW)",
  batteryparams3: "Charge cost (€/MWh)",
  batteryparams4: "Discharge cost (€/MWh)",
  batteryparams5: "Curtailment cost (€/MWh)",
  batteryparams6: "KWcontract costs (€/kW)",
  batteryparams7: "KWmax cost (€/kW)",
  batteryparams8: "Vastrecht (€/Year)",
  batteryparams9: "Total cycles",
  batteryparams10: "Grid connection (MW)",

  sliderName: "Bess ratio ",
  maxSocName: "Maximal State of Charge (MWh): ",
  transportCostTitle: "Transport costs",

  renewableData: "Renewable data",
  WindCheckbox: "Wind",
  SolarCheckbox: "Solar",

  //------EXPORT LOCALES------
  exportTitle1: "Input Data",
  exportTitle2: "Dataset",
  exportTitle3: "Results",
  exportTitle4: "Calculated Transport Costs",
  exportTitle5: "Calculated Expenses",

  //------SERVER STATUS LOCALES------
  serverStatus0: "Server error.",
  serverStatus1: "Server is not reachable.",
  serverStatus2: "Server is ONLINE!",
  serverStatus3: "Server is OFFLINE!",
  serverStatus4: "Server returned a non-JSON response.",
  serverStatus5: "data lengths are not equal",
  serverStatus6: "data is null",
  serverStatus7: "Session not found",

  //------INPUT PARAMETERS LOCALES------
  defaultsolver: "gurobi",
  secondSolver: "CBC online",
  yearComparison: "All",
  defaultTab: "tab1",

  importText: "Import data",
  import: "Import",
  selectedSolverText: "Solver",
  year: "Year",
  mainScenario: "Scenario 1",

  removeScenario: "✖",
  solvedIn: "Solved in ",

  //------IMPORT LOCALES------
  importButtonText1: "Loading model...",
  importButtonText2: "Error!",
  importError: "Unsupported file type",
  importName1: "Take",
  importName2: "Feed",
  importName3: "Price_C",
  importName4: "Volume_C",
  importName5: "Solar_Generation",
  importName6: "Wind_Generation",

  //------SOLVE STATUS LOCALES------
  solveStatus0: "Ïnput incomplete",
  solveStatus1: "Incomplete battery parameters",
  solveStatus2: "Invalid battery parameters",
  solveStatus3: "Renewable data not imported",
  solveStatus4: "At least one Imbalance/Congestion must be checked",
  solveStatus5: "Server not online",
  solveStatus6: "Error: not allowed to solve, not all data is ready.",
  solveStatus7: "No market data",
  solveStatus8: "For selected solver, an internet connection is required.",

  //------RUN STATUS LOCALES------
  runStatus0: "Computation stopped.",

  //------RESULTS TAB LOCALES------------------------------------
  //------GRAPH LOCALES------
  revenueMWComp: "Revenue/MW Comparison",
  revenueMWCompUnit: "Revenue kEUR/MW",
  absrevenueComp: "Absolute Revenue Comparison",
  revenueCompUnit: "Revenue kEUR",
  imbalance: "Imbalance",
  congestion: "Congestion",
  dayOfYearSelector: "Day of year selector ",
  hours: "Hours",
  total: "Total",

  chargePeakTitle: "Charge peak per week",
  chargePeakaxis: "Charge peak (MW)",

  imbalanceTitle: ": Imbalance market prices per PTU",
  imbalanceLabel1: "Take Price",
  imbalanceLabel2: "Feed Price",

  congestionTitle: ": Congestion market prices and volume per hour",
  congestionLabel1: "Price",
  congestionLabel2: "Volume",

  renGenTitle: ": Renewable generation per PTU",

  socTitle: ": State of Charge per PTU",
  socLabel: "State of Charge",

  MarketResultsTitlePre: ": Grid Charging and Discharging ",
  MarketResultsTitlePost: " market per PTU",
  MarketresultsCharging: "Charging",
  MarketresultsDischarging: "Discharging",

  revenue: "Revenue",
  profit: "Profit",
  revenueTC: "(Revenue - TC)",
  revenueProfitTitle: ": Revenue and profit per PTU",

  revenueTitle: "Revenue/MW per week",
  cumulRevenueMW: "Cumulative Revenue/MW",
  revenueMW: "Revenue/MW",
  profitMW: "Profit/MW",
  revenueTCMW: "(Revenue - TC)/MW",

  revenuePowerTitle: "Revenue and Power per market",

  installedBattery: "Installed Battery (",

  relativeRevenueMW: "Relative revenue/MW",

  absRevenueTitle: "Absolute revenue",

  ROCRevenue: "ROC of Revenue",
  ROCProfit: "ROC of Profit",
  ROCTC: "ROC of (Revenue - TC)",
  ROCUnit: "Rate of Change (kEUR/MW^2)",
  ROCTitle: "Rate of Change of Revenue and Profit",

  yearlyPeakTitle: "Optimized Yearly charge Peak (MW)",

  shareTCLabel: "Share Max TC",
  shareTCTitle: "Share Max possible Transport costs",

  cyclesAndLifetime: "Cycles and Lifetime",

  //------INPUT DATASET LOCALES------
  inputDataset: "Input Dataset",
  imbalanceMarket: "Imbalance Market:",
  congestionMarket: "Congestion Market:",
  renewableGeneration: "Renewable Generation:",
  maximum: "Maximum (€): ",
  minimum: "Minimum (€): ",
  occurence: "Occurence (%): ",

  maxOdn: "Maximum ~ODN (MW): ",
  minLdn: "Minimum ~LDN (MW): ",
  average: "Average (MW): ",
  occurenceGenerating: "Occurence generating (%): ",
  vollasturen: "Vollasturen (h): ",

  //------EXPENSES LOCALES------
  expenses: "Expenses",

  totalRevenue: "Total Revenue (€): ",
  totalRevenuePerMW: "Total Revenue (€/MW): ",
  totalProfits: "Total profits (€): ",
  totalProfitsPerMW: "Total profits (€/MW): ",
  totalCosts: "Total costs (€): ",
  totalChargingCosts: "Total charging costs (€): ",
  imbalanceMarketCost: "Imbalance market (€): ",
  congestionMarketCost: "Congestion market (€): ",
  totalDischargingCosts: "Total discharging costs (€): ",
  totalCurtailmentCosts: "Total curtailment costs (€): ",
  totalTransportCosts: "Total transport costs (€): ",
  operatingTime: "Bedrijfstijd, 600h norm (h): ",
  cycles: "Cycles: ",
  years: "Years",
  lifespan: "Lifespan (years): ",
  revenueImbalance: "Revenue Imbalance (€): ",
  revenueCongestion: "Revenue Congestion (€): ",
  powerImbalance: "Power Imbalance (MW): ",
  powerCongestion: "Power Congestion (MW): ",

  //------TRANSPORT COSTS LOCALES------
  transportCosts: "Transport Costs",

  realisedChargePeak: "Realised charge peak (kW): ",
  realisedTransportCosts: "Realised transport costs (€): ",
  realisedKWContract: "Realised KWContract (€): ",
  realisedKWMax: "Realised KWMax (€): ",
  weeks: "Weeks",
  week: "Week",
  chargePeak: "Chargepeak(kW)",
  chargepeakMW: "Chargepeak(MW)",
  kwMaxCost: "KWmax(€)",
  max: "Max",
  ofPossibleMaxTCs: " - of possible max TCs",
  ofPossibleMaxPeak: " - of possible max peak",
  vastrecht: "Vastrecht (€): ",
  possibleMaxTransportCosts: "Possible max transport costs (€): ",
  possibleMaxKWContract: "Possible max KWContract (€): ",
  possibleMaxKWMax: "Possible max KWMax (€): ",
  potentialTransportCosts: "Potential transport costs (€): ",
  potentialKWContract: "Potential KWContract (€): ",
  potentialKWMax: "Potential KWMax (€): ",
  kwMaxReduced: "KWMax reduced due to weeks of lower grid charge (€): ",

  //------BATTERY COMPARISON LOCALES------
  batteryPowerComparison: "Battery Power Comparison",
  batteryDepthComparison: "Battery Depth Comparison",

  percentageThreshold: "Percentage threshold: ",
  chosenBatterySize: "Chosen battery size (MW): ",
  respectiveRevenueMW: "Respective Revenue/MW (kEUR/MW): ",
  cratios: "C ratios: ",
  ratio: "Ratio",
  cyclesGraph: "Cycles",
  lifetimeGraph: "Lifetime",
};
