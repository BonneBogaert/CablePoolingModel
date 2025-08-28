import React, { useCallback, useEffect, useState } from "react";
import { Bar, Line } from "react-chartjs-2"; // I only use a bar, line chart
import * as XLSX from "xlsx";
import States from "./States"; // states for connection back end
import GraphService from "./components/GraphService";
import InputBox from "./components/InputBox";
import ResultBox from "./components/ResultBox";
import { computeShare, isAValidFloat, sumIgnoreNull } from "./utils"; //utility functions

// Style imports
import "./styles/style_button.css";
import "./styles/style_overlay.css";
import "./styles/style_slider.css";
import "./styles/style_tab.css";
import "./styles/style_text.css";
import "./styles/styles.css";

//locale, all strings
import { localization } from "./localization/localization";

//Format doc
//Shift + Alt + F, Ctrl+S

// The main component for the web application
function WebApp() {
  //-------------------------------STATES---------------------------------------
  //Template for new scenario
  const inputValuesTemplate = {
    // Input fields for the battery parameters with default placeholders
    batteryparams: [
      { label: localization.batteryparams1, placeholder: 92.2, value: "" },
      { label: localization.batteryparams2, placeholder: 56, value: "" },
      { label: localization.batteryparams3, placeholder: 41.79, value: "" },
      { label: localization.batteryparams4, placeholder: 41.79, value: "" },
      { label: localization.batteryparams5, placeholder: 74.48, value: "" },
      { label: localization.batteryparams6, placeholder: "", value: "" },
      { label: localization.batteryparams7, placeholder: "", value: "" },
      { label: localization.batteryparams8, placeholder: "", value: "" },
      { label: localization.batteryparams9, placeholder: 7000, value: "" },
      { label: localization.batteryparams10, placeholder: 200, value: "" },
      { label: localization.batteryparams11, placeholder: "", value: "" },
    ],
    // Slider value for the battery ratio
    bess_ratio: 0.5,
    transportCostType: "week",
    fixedkWcontract: false,
    kWmaxweighted: false,
    kWfixedvalue: 0,
    // Empty States for data fetched from the Excel file
    dataset: {
      timesteps: null,
      price_i_take: null,
      price_i_feed: null,
      time_steps: null,
      time_series: null,
      price_c: null,
      volume_c: null,
      wind_generation: null,
      renewable_generation: null,
      solar_generation: null,
      weekly_intervals_int: null,
    },
    windSolarChecked: [false, false], // [Wind, Solar] default state
    imbalanceCongestionChecked: [true, false], // [Imbalance, Congestion] default state
    YearDataset: null, // Year of the dataset
  };

  //Objects
  const [fetchData, setFetchData] = useState(null); //Object with fetched data from the server
  const [inputValuesList, setInputValuesList] = useState([inputValuesTemplate]); //List of scenario inputs, one default template present

  //States
  const [isModelImported, setIsModelImported] = useState([false]); //State to track if the model is imported
  const [isServerRunning, setIsServerRunning] = useState(false); //State to track if the server is running
  const [isLoading, setIsLoading] = useState(true); //State to track if the server is loading
  const [isGraphExpanded, setIsGraphExpanded] = useState(false); //State to track if the graph is expanded full-screen
  const [isSolving, setIsSolving] = useState(localization.solveStatus0); //Solver tracker, String = not allowed with message, 1 = allowed, 2 = solving, 3 = solved, 4 = error, 5 = cancelling

  //Strings
  const [activeTab, setActiveTab] = useState(localization.defaultTab); // Track active results tab, default is first one
  const [activeResultsTab, setActiveResultsTab] = useState(localization.defaultTab); // Track active results tab, default is first one
  const [runStatus, setRunStatus] = useState([]); //Solver status text array
  const [solver, setSolver] = useState(localization.secondSolver); //State to track which solver is selected, not necesary to set defaultSolver?

  //Integers
  const [daySelect, setDaySelect] = useState(1); // Check which date is selected, default is one

  //IDs
  const [sessionId, setSessionId] = useState(null); //Session id of the solver in backend for this front end session
  const [activeTaskID, setActiveTaskID] = useState(null); //Active task ID for shown data

  //Battery power/depth comparison
  const [batteryComparisonData, setBatteryComparisonData] = useState({}); //Data for battery comparison graph
  const [batteryComparisonGraphConfig, setBatteryComparisonGraphConfig] = useState({}); //Battery Graph Comparison configurations
  const [activeBatteryYear, setActiveBatteryYear] = useState(null); //Years volatility in battery comparison year selector
  const [intersectionSelector, setIntersectionSelector] = useState(90); // Selector for threshold value

  //-----------------------------RESULTS------------------------------------
  //Objects for calculated and results data
  const [inputSolver, setInputSolver] = useState({}); //inputs for different scenarios
  const [dataset, setDataset] = useState({});
  const [resultsSolver, setResultsSolver] = useState({}); // Raw results from solver
  const [calculatedMarketRenewables, setCalculatedMarketRenewables] = useState({}); //Calculated values, market & renewables
  const [calculatedTransportCosts, setCalculatedTransportCosts] = useState({}); //Calculated values, transport costs
  const [calculatedExpensiveInfo, setCalculatedExpensiveInfo] = useState({}); //Calculated values, expensive info

  //Graph configs
  const [expandedGraphConfig, setExpandedGraphConfig] = useState(null); //Graph config for expanded graph
  const [transportCostsGraphConfig, setTransportCostsGraphConfig] = useState(null); //Transport Costs Graph configurations
  const [marketGraphConfigs, setMarketGraphConfigs] = useState({}); //Market Graph configurations
  const [expenseGraphConfigs, setExpenseGraphConfigs] = useState({}); //Expense Graph Comparison configurations

  //-------------------------------FUNCTIONS------------------------------------
  //Function to check when it is allowed to solve,
  const checkIfAllowedToSolve = useCallback(
    async (newIsServerRunning, newList, newSolver) => {
      let allParamsValid = false;
      let incompleteParams = false;
      let atLeastOneImbalanceCongestionChecked = false;
      let notAllowedReason = "";
      let atLeastOneMarket = false;
      let solverValid = true;

      //For all scenarios
      newList.forEach((inputValues) => {
        //All battery params need to be valid
        allParamsValid = inputValues.batteryparams.every((param) => {
          return isAValidFloat(param.value) || isAValidFloat(param.placeholder);
        });

        //At least one market needs to be present
        atLeastOneMarket =
          (inputValues.dataset.price_i_take !== null && inputValues.dataset.price_i_feed !== null) ||
          (inputValues.dataset.price_c !== null && inputValues.dataset.volume_c !== null);

        // Check if any params are incomplete, there is a value or a placeholder
        incompleteParams = inputValues.batteryparams.some((param) => {
          return param.value === "" && param.placeholder === "";
        });

        //AT least one market is checked
        atLeastOneImbalanceCongestionChecked = (inputValues.imbalanceCongestionChecked ?? []).some((isChecked) => isChecked);

        // Update the reason for why it can't solve
        if (incompleteParams) {
          notAllowedReason = localization.solveStatus1;
          return;
        }
        if (!allParamsValid) {
          notAllowedReason = localization.solveStatus2;
          return;
        }
        if (!atLeastOneMarket) {
          notAllowedReason = localization.solveStatus7;
          return;
        }
        if (!atLeastOneImbalanceCongestionChecked) {
          notAllowedReason = localization.solveStatus4;
          return;
        }
      });

      if (!newIsServerRunning) {
        notAllowedReason = localization.solveStatus5;
      }

      //If all the rest is good, then check if there is an internet connection for the cbc solver, if this one is selected
      //TODO: fix for gijs
      /*if (
        newSolver === localization.secondSolver &&
        solver &&
        newIsServerRunning &&
        allParamsValid &&
        !incompleteParams &&
        atLeastOneImbalanceCongestionChecked &&
        atLeastOneMarket
      ) {
        const internetConnection = await checkInternetConnection();
        solverValid = internetConnection;

        notAllowedReason = localization.solveStatus8;
      }*/

      //If all is good, enable button, else set error message
      if (
        solver &&
        newIsServerRunning &&
        allParamsValid &&
        !incompleteParams &&
        atLeastOneImbalanceCongestionChecked &&
        atLeastOneMarket &&
        solverValid
      ) {
        //check if type of isSolving is a string
        if (typeof isSolving === "string") {
          setIsSolving(1);
        }
      } else {
        setIsSolving(notAllowedReason);
      }
    },
    [solver, isSolving]
  );

  // Function to check the server status and fetch results if necesary
  const checkServerStatus = useCallback(
    (needsToFetch) => {
      setIsLoading(false);

      fetch("/cablepooling/get_state")
        .then((response) => {
          if (response.status === 200) {
            return response.json();
          } else if (response.status === 500) {
            setIsServerRunning(false);
            throw new Error(localization.serverStatus0);
          } else {
            throw new Error(localization.serverStatus1);
          }
        })
        .then((data) => {
          if (data.state && data.state === States.RUNNING) {
            console.log(localization.serverStatus2);
            setIsServerRunning(true);

            checkIfAllowedToSolve(true, inputValuesList, solver);

            if (needsToFetch) {
              fetchResults();
            }
          } else {
            console.log(localization.serverStatus3);

            setIsLoading(false);
          }
        })
        .catch((error) => {
          console.log("Error:", error);
          setIsLoading(false);
        });
    },
    [checkIfAllowedToSolve, inputValuesList, solver]
  );

  //reset all objects, cleanup
  function resetAll() {
    console.log(resetAll.name);
    setInputSolver({});
    setDataset({});
    setResultsSolver({});

    setCalculatedMarketRenewables({});
    setCalculatedTransportCosts({});
    setCalculatedExpensiveInfo({});

    setActiveTaskID(null);
    setSessionId(null);
    setDaySelect(1);

    setBatteryComparisonData({});
    setBatteryComparisonGraphConfig({});
    setActiveBatteryYear(null);
    setIntersectionSelector(90);

    setExpandedGraphConfig(null);
    setTransportCostsGraphConfig(null);
    setMarketGraphConfigs({});
    setExpenseGraphConfigs({});
  }

  // Function to fetch the last results from the server and make them available to show
  const fetchResults = () => {
    //get last results to test with
    fetch("/cablepooling/get_last_results")
      .then((response) => {
        if (!response.ok) {
          return null;
        }
        if (response.status === 500) {
          setIsServerRunning(false);
          throw new Error(localization.serverStatus0);
        }
        setIsServerRunning(true);
        return response.json();
      })
      .then((data) => {
        if (data !== null && (data.error === null || data.error === undefined) && Object.keys(data).length > 0) {
          console.log("Last results found.");
          setFetchData(data);
        } else {
          console.log("No last results found.");
        }
      })
      .catch((error) => {
        console.log("Error:", error);
      });
  };

  //--------------------POST-PROCESSING RESULTS---------------------------

  //Show first tab about market and renewables from imported model, solving not necesarry, only input data
  const setInputDatasetResults = useCallback(() => {
    console.log("setMarketRenewables");

    let calculatedMarketRenewablesByTaskId = {};

    //For every scenario, fill in the left box with all the calculated elements
    for (let taskId in dataset) {
      const taskDataset = dataset[taskId]; // get dataset

      let maxPrice = 0;
      let minPrice = 0;

      if (taskDataset.price_i_take && taskDataset.price_i_feed) {
        maxPrice = Math.max(Math.max(...taskDataset.price_i_take), Math.max(...taskDataset.price_i_feed));
        minPrice = Math.min(Math.min(...taskDataset.price_i_take), Math.min(...taskDataset.price_i_feed));
      }

      let validPriceC = [];
      let maxPriceC = 0;
      let minPriceC = 0;
      let occurancePriceC = 0;

      if (taskDataset.price_c && taskDataset.volume_c) {
        validPriceC = taskDataset.price_c.filter((value) => value !== null && value !== undefined);
        maxPriceC = validPriceC.length > 0 ? Math.max(...validPriceC) : 0;
        minPriceC = validPriceC.length > 0 ? Math.min(...validPriceC) : 0;
        occurancePriceC = (100 * validPriceC.length) / taskDataset.price_c.length;
      }

      let maxRenGen = 0;
      let minRenGen = 0;
      let averageRenGen = 0;
      let occuranceRenGen = 0;
      let vollastUrenRenGen = 0;

      if (taskDataset.renewable_generation) {
        maxRenGen = Math.max(...taskDataset.renewable_generation);
        minRenGen = Math.min(...taskDataset.renewable_generation);
        averageRenGen = taskDataset.renewable_generation.reduce((a, b) => a + b, 0) / taskDataset.renewable_generation.length;
        const positiveCount = taskDataset.renewable_generation.filter((value) => value > 0).length;
        const totalValues = taskDataset.renewable_generation.length;

        if (totalValues > 0) {
          occuranceRenGen = (positiveCount / totalValues) * 100;
        }

        vollastUrenRenGen = taskDataset.renewable_generation.reduce((a, b) => a + b, 0) / (4 * maxRenGen);
      }

      let maxWindGen = 0;
      let minWindGen = 0;
      let averageWindGen = 0;
      let occuranceWindGen = 0;
      let vollastUrenWind = 0;

      if (taskDataset.wind_generation) {
        maxWindGen = Math.max(...taskDataset.wind_generation);
        minWindGen = Math.min(...taskDataset.wind_generation);
        averageWindGen = taskDataset.wind_generation.reduce((a, b) => a + b, 0) / taskDataset.wind_generation.length;
        const positiveCount = taskDataset.wind_generation.filter((value) => value > 0).length;
        const totalValues = taskDataset.wind_generation.length;

        if (totalValues > 0) {
          occuranceWindGen = (positiveCount / totalValues) * 100;
        }

        vollastUrenWind = taskDataset.wind_generation.reduce((a, b) => a + b, 0) / (4 * maxWindGen);
      }

      let maxSolarGen = 0;
      let minSolarGen = 0;
      let averageSolarGen = 0;
      let occuranceSolarGen = 0;
      let vollastUrenSolar = 0;

      if (taskDataset.solar_generation) {
        maxSolarGen = Math.max(...taskDataset.solar_generation);
        minSolarGen = Math.min(...taskDataset.solar_generation);
        averageSolarGen = taskDataset.solar_generation.reduce((a, b) => a + b, 0) / taskDataset.solar_generation.length;
        const positiveCount = taskDataset.solar_generation.filter((value) => value > 0).length;
        const totalValues = taskDataset.solar_generation.length;

        if (totalValues > 0) {
          occuranceSolarGen = (positiveCount / totalValues) * 100;
        }

        vollastUrenSolar = taskDataset.solar_generation.reduce((a, b) => a + b, 0) / (4 * maxSolarGen);
      }

      //put everything in a dictionary per taskID
      calculatedMarketRenewablesByTaskId[taskId] = {
        imbalanceDetails: [maxPrice, minPrice],
        congestionDetails: [maxPriceC, minPriceC, occurancePriceC],
        renGenDetails: [maxRenGen, minRenGen, averageRenGen, occuranceRenGen, vollastUrenRenGen],
        windGenDetails: [maxWindGen, minWindGen, averageWindGen, occuranceWindGen, vollastUrenWind],
        solarGenDetails: [maxSolarGen, minSolarGen, averageSolarGen, occuranceSolarGen, vollastUrenSolar],
      };
    }

    setCalculatedMarketRenewables(calculatedMarketRenewablesByTaskId);
  }, [dataset]);

  //Show second tab about expensive info from imported model
  const setExpensesResults = useCallback(
    (allTransportInfo) => {
      console.log("setComputedResults");

      let computedResultsByTaskId = {};

      //Per scenario
      for (let taskId in resultsSolver) {
        const taskResults = resultsSolver[taskId];
        const taskInput = inputSolver[taskId];

        //Check before using it
        if (taskInput === null || taskInput === undefined) {
          console.log("taskInput is undefined or null");
          return;
        }

        //Money stuff
        const total_revenue_temp = sumIgnoreNull(taskResults.Revenue);
        const total_revenue_MW_temp = total_revenue_temp / taskInput.power_output;
        const total_profits_temp = sumIgnoreNull(taskResults.Profit_notc) - allTransportInfo[taskId].TotTransport[0];
        const total_profit_MW_temp = total_profits_temp / taskInput.power_output;
        const total_costs_temp = total_revenue_temp - total_profits_temp;

        const totCycles_temp =
          (sumIgnoreNull(taskResults.charge_i) +
            sumIgnoreNull(taskResults.discharge_i) +
            sumIgnoreNull(taskResults.charge_c) +
            sumIgnoreNull(taskResults.discharge_c)) /
          ((taskInput.power_output * 2 * 4) / taskInput.bess_ratio);

        //Lifespan battery
        const totLifespan_temp = taskInput.tot_cycles / totCycles_temp;

        //Power Imbalance && Congestion
        const PowerImbalance_temp = sumIgnoreNull(taskResults.charge_i) + sumIgnoreNull(taskResults.discharge_i);
        const PowerCongestion_temp = sumIgnoreNull(taskResults.charge_c) + sumIgnoreNull(taskResults.discharge_c);
        const totalPower_temp = PowerImbalance_temp + PowerCongestion_temp;

        //Revenue Imbalance && Congestion
        const RevenueImbalance_temp = sumIgnoreNull(taskResults.Income_Price_I);
        const RevenueCongestion_temp = sumIgnoreNull(taskResults.Income_Price_C);

        //renewable generation
        const renewableGeneration = dataset[taskId].renewable_generation;

        //The charging that comes from the renewables, loop over charge_i
        const ChargingRenewable = taskResults.charge_i.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.charge_c[index] || 0;
          const dischargeI = taskResults.discharge_i[index] || 0;
          const dischargeC = taskResults.discharge_c[index] || 0;

          if (chargeI === 0 && chargeC === 0) {
            return 0;
          }

          //for every quarter, add charge, minus discharge
          let totalChargeNeed = chargeI + chargeC - dischargeI - dischargeC;

          //if the need is negative, put it to 0 (more discharge than charge)
          if (totalChargeNeed < 0) {
            totalChargeNeed = 0;
          }

          //check if there is renewable generation, if not, return 0
          if (renewableGeneration === undefined || renewableGeneration === null) {
            return 0;
          }

          //If the renewable generation is enough, return the total charge need
          if (totalChargeNeed <= renewableGeneration[index]) {
            return totalChargeNeed;
          }

          //If renewable generation is negative return 0, else return the renewable generation (following the line)
          return Math.max(0, renewableGeneration[index]);
        });

        let nettoCharging = [];
        let nettoDischarging = [];

        //The charging that comes from the grid, loop over charge_i
        const chargingGridtemp = taskResults.charge_i.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.charge_c[index] || 0;
          const dischargeI = taskResults.discharge_i[index] || 0;
          const dischargeC = taskResults.discharge_c[index] || 0;

          // Calculate total charging need.
          let totalChargeNeed = chargeI + chargeC;
          nettoCharging.push(totalChargeNeed);

          let totalDischargeNeed = dischargeI + dischargeC;
          nettoDischarging.push(-totalDischargeNeed);

          //total need
          let totalNeed = totalChargeNeed - totalDischargeNeed;

          // If there is no charging activity, return 0.
          if (chargeI === 0 && chargeC === 0) {
            return 0;
          }

          //check if total need is negative, then return 0
          if (totalNeed < 0) {
            totalNeed = 0;
          }

          //if no renewable generation, everything from grid
          if (renewableGeneration === undefined || renewableGeneration === null) {
            return -totalNeed;
          }

          // Check if renewable generation can fulfill the charge need, all is in renewable generation
          if (totalNeed <= renewableGeneration[index]) {
            return 0; // The grid doesn't need to supply anything.
          }

          // If renewable generation is not sufficient, charge the remaining from the grid, negative
          return -(totalNeed - Math.max(0, renewableGeneration[index]));
        });

        const cumulativeRevenuePerWeek = [];
        const TotWeeklyRevenue = [];

        if (taskInput.transportCostType === 'week') {
          let cumulativeRevenuePerMW = 0;
          // const cumulativeRevenuePerWeek = [];
          // const TotWeeklyRevenue = [];
          for (let i = 0; i < taskResults.Revenue.length; i += 672) {
            const chunk = taskResults.Revenue.slice(i, i + 672);
            const weeklyRevenue = chunk.reduce((acc, curr) => acc + curr, 0);

            const weeklyRevenuetemp = weeklyRevenue / taskInput.power_output;

            TotWeeklyRevenue.push(weeklyRevenuetemp);
            cumulativeRevenuePerMW += weeklyRevenuetemp;

            cumulativeRevenuePerWeek.push(cumulativeRevenuePerMW);
          }
        }

        const cumulativeRevenuePerMonth = [];
        const TotMonthlyRevenue = [];

        if (taskInput.transportCostType === 'month') {
          let cumulativeRevenuePerMW = 0;
          // const cumulativeRevenuePerMonth = [];
          // const TotMonthlyRevenue = [];
          let monthLength;
          if (taskInput.yearDataset % 4 === 0) {
            monthLength = [2976, 2688, 2972, 2880, 2976, 2880, 2976, 2976, 2880, 2980, 2880, 2976];
          }
          else {
            monthLength = [2976, 2784, 2972, 2880, 2976, 2880, 2976, 2976, 2880, 2980, 2880, 2976];
          }
          let j = 0
          for (let i = 0; i < taskResults.Revenue.length; i += monthLength[j]) {
            const chunk = taskResults.Revenue.slice(i, i + monthLength[j]);
            const monthlyRevenue = chunk.reduce((acc, curr) => acc + curr, 0);

            const monthlyRevenuetemp = monthlyRevenue / taskInput.power_output;

            TotMonthlyRevenue.push(monthlyRevenuetemp);
            cumulativeRevenuePerMW += monthlyRevenuetemp;

            cumulativeRevenuePerMonth.push(cumulativeRevenuePerMW);
            j += 1;
          }
        }

        const chargingCosttemp = ((sumIgnoreNull(taskResults.charge_i) + sumIgnoreNull(taskResults.charge_c)) * taskInput.charge_cost) / 4;
        const chargingICosttemp = (sumIgnoreNull(taskResults.charge_i) * taskInput.charge_cost) / 4;
        const chargingCCosttemp = (sumIgnoreNull(taskResults.charge_c) * taskInput.charge_cost) / 4;
        const disChargingCosttemp =
          ((sumIgnoreNull(taskResults.discharge_i) + sumIgnoreNull(taskResults.discharge_c)) * taskInput.discharge_cost) / 4;
        const disChargingICosttemp = (sumIgnoreNull(taskResults.discharge_i) * taskInput.discharge_cost) / 4;
        const disChargingCCosttemp = (sumIgnoreNull(taskResults.discharge_c) * taskInput.discharge_cost) / 4;

        const curtailmentCosttemp = (sumIgnoreNull(taskResults.curtail_solar) * taskInput.curtailment_cost) / 4;
        const transportCosttemp = allTransportInfo[taskId].TotTransport[0];

        const curtailment = taskResults.curtail_solar;

        let bedrijfstijd = 0;
        if (allTransportInfo[taskId].MaxPeak[0] !== 0) {
          bedrijfstijd = -sumIgnoreNull(chargingGridtemp) / 4 / (allTransportInfo[taskId].MaxPeak[0] / 1000);
        }

        //left box computations expenses
        if (taskInput.transportCostType === 'week') {
          computedResultsByTaskId[taskId] = {
            TotRevenue: total_revenue_temp,
            TotRevenueMW: total_revenue_MW_temp,
            TotProfits: [total_profits_temp, computeShare(total_profits_temp, total_revenue_temp)],
            TotProfitsMW: total_profit_MW_temp,
            TotCosts: [total_costs_temp, computeShare(total_costs_temp, total_revenue_temp)],

            TotCurtailment: [curtailmentCosttemp, computeShare(curtailmentCosttemp, total_costs_temp)],
            TotChargingCost: [chargingCosttemp, computeShare(chargingCosttemp, total_costs_temp)],
            TotChargingICost: [chargingICosttemp, computeShare(chargingICosttemp, chargingCosttemp)],
            TotChargingCCost: [chargingCCosttemp, computeShare(chargingCCosttemp, chargingCosttemp)],
            TotDischargingCost: [disChargingCosttemp, computeShare(disChargingCosttemp, total_costs_temp)],
            TotDischargingICost: [disChargingICosttemp, computeShare(disChargingICosttemp, disChargingCosttemp)],
            TotDischargingCCost: [disChargingCCosttemp, computeShare(disChargingCCosttemp, disChargingCosttemp)],

            TotTransportCost: [transportCosttemp, computeShare(transportCosttemp, total_costs_temp)],
            ChargingGrid: chargingGridtemp,

            TotCycles: totCycles_temp,
            TotLifespan: totLifespan_temp,
            RevenueImbalance: [RevenueImbalance_temp, computeShare(RevenueImbalance_temp, total_revenue_temp)],
            RevenueCongestion: [RevenueCongestion_temp, computeShare(RevenueCongestion_temp, total_revenue_temp)],
            PowerImbalance: [PowerImbalance_temp, computeShare(PowerImbalance_temp, totalPower_temp)],
            PowerCongestion: [PowerCongestion_temp, computeShare(PowerCongestion_temp, totalPower_temp)],
            ChargingGridSum: -sumIgnoreNull(chargingGridtemp)/4,
            ChargingRenewable: ChargingRenewable,
            curtailment: curtailment,
            CumulativeRevenuePerWeek: cumulativeRevenuePerWeek,
            TotWeeklyRevenue: TotWeeklyRevenue,

            bedrijfstijd: bedrijfstijd,

            nettoCharging: nettoCharging,
            nettoDischarging: nettoDischarging,

            transportCostType: taskInput.transportCostType,
          };
        }
        if (taskInput.transportCostType === 'month') {
          computedResultsByTaskId[taskId] = {
            TotRevenue: total_revenue_temp,
            TotRevenueMW: total_revenue_MW_temp,
            TotProfits: [total_profits_temp, computeShare(total_profits_temp, total_revenue_temp)],
            TotProfitsMW: total_profit_MW_temp,
            TotCosts: [total_costs_temp, computeShare(total_costs_temp, total_revenue_temp)],

            TotCurtailment: [curtailmentCosttemp, computeShare(curtailmentCosttemp, total_costs_temp)],
            TotChargingCost: [chargingCosttemp, computeShare(chargingCosttemp, total_costs_temp)],
            TotChargingICost: [chargingICosttemp, computeShare(chargingICosttemp, chargingCosttemp)],
            TotChargingCCost: [chargingCCosttemp, computeShare(chargingCCosttemp, chargingCosttemp)],
            TotDischargingCost: [disChargingCosttemp, computeShare(disChargingCosttemp, total_costs_temp)],
            TotDischargingICost: [disChargingICosttemp, computeShare(disChargingICosttemp, disChargingCosttemp)],
            TotDischargingCCost: [disChargingCCosttemp, computeShare(disChargingCCosttemp, disChargingCosttemp)],

            TotTransportCost: [transportCosttemp, computeShare(transportCosttemp, total_costs_temp)],
            ChargingGridSum: -sumIgnoreNull(chargingGridtemp)/4,

            TotCycles: totCycles_temp,
            TotLifespan: totLifespan_temp,
            RevenueImbalance: [RevenueImbalance_temp, computeShare(RevenueImbalance_temp, total_revenue_temp)],
            RevenueCongestion: [RevenueCongestion_temp, computeShare(RevenueCongestion_temp, total_revenue_temp)],
            PowerImbalance: [PowerImbalance_temp, computeShare(PowerImbalance_temp, totalPower_temp)],
            PowerCongestion: [PowerCongestion_temp, computeShare(PowerCongestion_temp, totalPower_temp)],
            ChargingGrid: chargingGridtemp,
            ChargingRenewable: ChargingRenewable,
            curtailment: curtailment,
            CumulativeRevenuePerMonth: cumulativeRevenuePerMonth,
            TotMonthlyRevenue: TotMonthlyRevenue,

            bedrijfstijd: bedrijfstijd,

            nettoCharging: nettoCharging,
            nettoDischarging: nettoDischarging,

            transportCostType: taskInput.transportCostType,
          };
        }
      }

      // Once you have computed all results for each taskId, set the state.
      setCalculatedExpensiveInfo(computedResultsByTaskId);
    },
    [dataset, resultsSolver, inputSolver]
  );

  //Show third tab about transport costs from imported model, also show charge peak graph
  const setTransportCostsResults = useCallback(() => {
    console.log("setTransportAndShares");

    // Initialize an object to hold the calculated transport costs for each taskId.
    let calculatedTransportCostsByTaskId = {};

    // Loop through each taskId in resultsSolver.
    for (let taskId in resultsSolver) {
      // Retrieve the results for this taskId.
      const taskResults = resultsSolver[taskId];
      const taskInput = inputSolver[taskId];
      if (taskInput === null || taskInput === undefined) {
        return;
      }

      let charge_peak;
      if (taskInput.fixedkWcontract === true) {
        charge_peak = taskResults.kWfixedvalue;
      }
      if (taskInput.fixedkWcontract === false) {
        charge_peak = taskResults.grid_charge_peak;
      }
      const KWContract = charge_peak * taskInput.KWcontract_costs * 1000;

      let nettoCharging = [];
      let nettoDischarging = [];
      const renewableGeneration = dataset[taskId].renewable_generation;

      //The charging that comes from the grid, loop over charge_i
      const chargingGridtemp = taskResults.charge_i.map((val, index) => {
        const chargeI = val || 0;
        const chargeC = taskResults.charge_c[index] || 0;
        const dischargeI = taskResults.discharge_i[index] || 0;
        const dischargeC = taskResults.discharge_c[index] || 0;

        // Calculate total charging need.
        let totalChargeNeed = chargeI + chargeC;
        nettoCharging.push(totalChargeNeed);

        let totalDischargeNeed = dischargeI + dischargeC;
        nettoDischarging.push(-totalDischargeNeed);

        //total need
        let totalNeed = totalChargeNeed - totalDischargeNeed;

        // If there is no charging activity, return 0.
        if (chargeI === 0 && chargeC === 0) {
          return 0;
        }

        //check if total need is negative, then return 0
        if (totalNeed < 0) {
          totalNeed = 0;
        }

        //if no renewable generation, everything from grid
        if (renewableGeneration === undefined || renewableGeneration === null) {
          return -totalNeed;
        }

        // Check if renewable generation can fulfill the charge need, all is in renewable generation
        if (totalNeed <= renewableGeneration[index]) {
          return 0; // The grid doesn't need to supply anything.
        }

        // If renewable generation is not sufficient, charge the remaining from the grid, negative
        return -(totalNeed - Math.max(0, renewableGeneration[index]));
      });

      if (taskInput.transportCostType === 'week') {

        const charge_peak_week_temp = taskResults.grid_weekly_charge_peak.map((value) => value * 1000);
        const totalChargePeakWeek_temp = charge_peak_week_temp.reduce((a, b) => a + b, 0);
        const KWMax_week = charge_peak_week_temp.map((value) => value * taskInput.KWmax_costs);
        const maxPeak_temp = Math.max(...charge_peak_week_temp);

        const totalKWMax_temp = KWMax_week.reduce((a, b) => a + b, 0);

        const vastrecht_temp = taskInput.vastrecht;

        let kWh_costs = 0;

        if (maxPeak_temp !== 0) {
          kWh_costs = -sumIgnoreNull(chargingGridtemp) / 4 * taskInput.tckWh_cost * 1000;
        }

        const TotTransport_temp = KWContract + totalKWMax_temp + vastrecht_temp + kWh_costs;

        //hypotethical
        const max_KWMax_potential_temp = Math.max(...KWMax_week) * 52;
        const max_KWContract_potential_temp = KWContract;
        const max_Vastrecht_potential_temp = vastrecht_temp;
        const max_kWh_costs_potential_temp = Math.max(...charge_peak_week_temp)/4 * taskInput.tckWh_cost * 1000 * 365*24*7*4;
        const max_transportcosts_potential = max_KWMax_potential_temp + max_KWContract_potential_temp + vastrecht_temp + max_kWh_costs_potential_temp;
        const peak_size_potential = Math.max(...charge_peak_week_temp) / 1000;

        //max possible transport costs
        const max_KWMax_possible =
          Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.KWmax_costs * 1000 * 52;
        const max_KWContract_possible =
          Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.KWcontract_costs * 1000;
        const max_Vastrecht_possible = vastrecht_temp;
        const max_kWh_costs_possible = Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.tckWh_cost * 365 * 24 * 7 * 4;
        const max_transportcosts_possible = max_KWMax_possible + max_KWContract_possible + vastrecht_temp + max_kWh_costs_possible;

        //KWMax costs reduced due to weeks of lower grid charge
        const KWMaxcostsreduceddueto_temp = max_KWMax_potential_temp - totalKWMax_temp;

        calculatedTransportCostsByTaskId[taskId] = {
          KWContract: [KWContract, computeShare(KWContract, TotTransport_temp)],
          KWMax: KWMax_week,
          totalKWMax: [totalKWMax_temp, computeShare(totalKWMax_temp, TotTransport_temp)],
          Charge_peak_week: charge_peak_week_temp,
          Charge_peak: charge_peak_week_temp,
          TotVastrecht: [vastrecht_temp, computeShare(vastrecht_temp, TotTransport_temp)],
          TotkWhcost: [kWh_costs, computeShare(kWh_costs, TotTransport_temp)],
          totalChargePeakWeek: totalChargePeakWeek_temp,
          totalChargePeak: totalChargePeakWeek_temp,
          TotTransport: [TotTransport_temp, computeShare(TotTransport_temp, max_transportcosts_possible)],
          PotKWMax: max_KWMax_potential_temp,
          MaxPeak: [maxPeak_temp, computeShare(maxPeak_temp, parseFloat(taskInput.power_output) * 1000)],
          MaxKWMax: Math.max(...KWMax_week),

          PossibleKWMax: [max_KWMax_possible, computeShare(max_KWMax_possible, max_transportcosts_possible)],
          PossibleKWContract: [max_KWContract_possible, computeShare(max_KWContract_possible, max_transportcosts_possible)],
          PossibleVastrecht: [max_Vastrecht_possible, computeShare(max_Vastrecht_possible, max_transportcosts_possible)],
          PossibleKWhcost: [max_kWh_costs_possible, computeShare(max_kWh_costs_possible, max_transportcosts_possible)],
          PossibleTotTransport: max_transportcosts_possible,

          PotentialKWMax: [max_KWMax_potential_temp, computeShare(max_KWMax_potential_temp, max_transportcosts_potential)],
          PotentialKWContract: [max_KWContract_potential_temp, computeShare(max_KWContract_potential_temp, max_transportcosts_potential)],
          PotentialVastrecht: [max_Vastrecht_potential_temp, computeShare(max_Vastrecht_potential_temp, max_transportcosts_potential)],
          PotentialKWhcost: [max_kWh_costs_potential_temp, computeShare(max_kWh_costs_potential_temp, max_transportcosts_potential)],
          PotentialTotTransport: max_transportcosts_potential,
          PotentialPeakSize: peak_size_potential,

          KWMaxcostsreduceddueto: KWMaxcostsreduceddueto_temp,

          graphLabel: taskInput.label_scenario,

          transportCostType: taskInput.transportCostType,
        };
      }
      if (taskInput.transportCostType === 'month') {

        const charge_peak_month_temp = taskResults.grid_monthly_charge_peak.map((value) => value * 1000);
        const totalChargePeakMonth_temp = charge_peak_month_temp.reduce((a, b) => a + b, 0);
        const KWMax_month = charge_peak_month_temp.map((value) => value * taskInput.KWmax_costs);
        const maxPeak_temp = Math.max(...charge_peak_month_temp);

        const totalKWMax_temp = KWMax_month.reduce((a, b) => a + b, 0);

        const vastrecht_temp = taskInput.vastrecht;

        let kWh_costs = 0;

        if (maxPeak_temp !== 0) {
          kWh_costs = -sumIgnoreNull(chargingGridtemp) / 4 * taskInput.tckWh_cost * 1000;
        }

        const TotTransport_temp = KWContract + totalKWMax_temp + vastrecht_temp + kWh_costs;

        //hypotethical
        const max_KWMax_potential_temp = Math.max(...KWMax_month) * 12;
        const max_KWContract_potential_temp = KWContract;
        const max_Vastrecht_potential_temp = vastrecht_temp;
        const max_kWh_costs_potential_temp = Math.max(...charge_peak_month_temp)/4 * taskInput.tckWh_cost * 1000 * 365*24*7*4;
        const max_transportcosts_potential = max_KWMax_potential_temp + max_KWContract_potential_temp + vastrecht_temp + max_kWh_costs_potential_temp;
        const peak_size_potential = Math.max(...charge_peak_month_temp) / 1000;

        //max possible transport costs
        const max_KWMax_possible =
          Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.KWmax_costs * 1000 * 12;
        const max_KWContract_possible =
          Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.KWcontract_costs * 1000;
        const max_Vastrecht_possible = vastrecht_temp;
        const max_kWh_costs_possible = Math.min(parseFloat(taskInput.power_output), parseFloat(taskInput.grid_connection)) * taskInput.tckWh_cost * 365 * 24 * 7 * 4;
        const max_transportcosts_possible = max_KWMax_possible + max_KWContract_possible + vastrecht_temp + max_kWh_costs_possible;

        //KWMax costs reduced due to months of lower grid charge
        const KWMaxcostsreduceddueto_temp = max_KWMax_potential_temp - totalKWMax_temp;

        calculatedTransportCostsByTaskId[taskId] = {
          KWContract: [KWContract, computeShare(KWContract, TotTransport_temp)],
          KWMax: KWMax_month,
          totalKWMax: [totalKWMax_temp, computeShare(totalKWMax_temp, TotTransport_temp)],
          Charge_peak_month: charge_peak_month_temp,
          Charge_peak: charge_peak_month_temp,
          TotVastrecht: [vastrecht_temp, computeShare(vastrecht_temp, TotTransport_temp)],
          TotkWhcost: [kWh_costs, computeShare(kWh_costs, TotTransport_temp)],
          totalChargePeakMonth: totalChargePeakMonth_temp,
          totalChargePeak: totalChargePeakMonth_temp,
          TotTransport: [TotTransport_temp, computeShare(TotTransport_temp, max_transportcosts_possible)],
          PotKWMax: max_KWMax_potential_temp,
          MaxPeak: [maxPeak_temp, computeShare(maxPeak_temp, parseFloat(taskInput.power_output) * 1000)],
          MaxKWMax: Math.max(...KWMax_month),

          PossibleKWMax: [max_KWMax_possible, computeShare(max_KWMax_possible, max_transportcosts_possible)],
          PossibleKWContract: [max_KWContract_possible, computeShare(max_KWContract_possible, max_transportcosts_possible)],
          PossibleVastrecht: [max_Vastrecht_possible, computeShare(max_Vastrecht_possible, max_transportcosts_possible)],
          PossibleKWhcost: [max_kWh_costs_possible, computeShare(max_kWh_costs_possible, max_transportcosts_possible)],
          PossibleTotTransport: max_transportcosts_possible,

          PotentialKWMax: [max_KWMax_potential_temp, computeShare(max_KWMax_potential_temp, max_transportcosts_potential)],
          PotentialKWContract: [max_KWContract_potential_temp, computeShare(max_KWContract_potential_temp, max_transportcosts_potential)],
          PotentialVastrecht: [max_Vastrecht_potential_temp, computeShare(max_Vastrecht_potential_temp, max_transportcosts_potential)],
          PotentialKWhcost: [max_kWh_costs_potential_temp, computeShare(max_kWh_costs_potential_temp, max_transportcosts_potential)],
          PotentialTotTransport: max_transportcosts_potential,
          PotentialPeakSize: peak_size_potential,

          KWMaxcostsreduceddueto: KWMaxcostsreduceddueto_temp,

          graphLabel: taskInput.label_scenario,

          transportCostType: taskInput.transportCostType,
        };
      }
    }

    // Now you can set the calculated values.
    setCalculatedTransportCosts(calculatedTransportCostsByTaskId);

    setTransportCostsGraphConfig({ charge_peak: GraphService.ChargePeakBarChart(calculatedTransportCostsByTaskId) });

    return calculatedTransportCostsByTaskId;
  }, [inputSolver, resultsSolver]);

  const setBatteryComparisonResults = useCallback(
    (state) => {
      console.log("setBatteryComparison");

      const dataByYear = {};

      const revenueMWList = {};
      const absRevenueList = {};
      let xAxisListAll = {};
      let intersectionXByYear = {};
      let intersectionYByYear = {};

      for (let taskId in inputSolver) {
        const year = inputSolver[taskId].yearDataset;

        if (activeBatteryYear === null) {
          setActiveBatteryYear(year);
        }

        if (!dataByYear[year]) {
          dataByYear[year] = {
            xAxisList: [],
            revenueMWList: [],
            profitMWList: [],
            revenueMWListMinusTransport: [],
            yearlyPeak: [],
            shareTC: [],
            revenueList: [],
            profitList: [],
            revenueListMinusTransport: [],
            cycles: [],
            lifetime: [],
          };
        }

        if (state === 1) {
          dataByYear[year].xAxisList.push(parseFloat(inputSolver[taskId].power_output));
        } else if (state === 2) {
          dataByYear[year].xAxisList.push(parseFloat(inputSolver[taskId].power_output) / parseFloat(inputSolver[taskId].bess_ratio));
        }

        const taskExpensiveInfo = calculatedExpensiveInfo[taskId];
        if (taskExpensiveInfo === undefined || taskExpensiveInfo === null) {
          console.log("taskExpensiveInfo is undefined or null");
          return;
        }

        dataByYear[year].revenueList.push(taskExpensiveInfo.TotRevenue);
        dataByYear[year].profitList.push(taskExpensiveInfo.TotProfits[0]);
        dataByYear[year].revenueListMinusTransport.push(taskExpensiveInfo.TotRevenue - taskExpensiveInfo.TotTransportCost[0]);

        dataByYear[year].revenueMWList.push(taskExpensiveInfo.TotRevenueMW);
        dataByYear[year].profitMWList.push(taskExpensiveInfo.TotProfitsMW);
        const taskInput = inputSolver[taskId];
        dataByYear[year].revenueMWListMinusTransport.push(
          (taskExpensiveInfo.TotRevenue - taskExpensiveInfo.TotTransportCost[0]) / taskInput.power_output
        );

        dataByYear[year].cycles.push(taskExpensiveInfo.TotCycles);
        dataByYear[year].lifetime.push(taskExpensiveInfo.TotLifespan);

        const taskTransportInfo = calculatedTransportCosts[taskId];
        dataByYear[year].shareTC.push(taskTransportInfo.TotTransport[1]);

        dataByYear[year].yearlyPeak.push(taskTransportInfo.PotentialPeakSize);
      }

      const graphConfigByYear = {};

      for (const year in dataByYear) {
        const yearData = dataByYear[year];

        // Combine the lists into an array of objects for this particular year
        const combinedList = yearData.xAxisList.map((power, index) => ({
          power,
          revenueMW: yearData.revenueMWList[index],
          profitMW: yearData.profitMWList[index],
          revenueMWMinusTransport: yearData.revenueMWListMinusTransport[index],
          revenue: yearData.revenueList[index],
          profit: yearData.profitList[index],
          revenueMinusTransport: yearData.revenueListMinusTransport[index],
          yearlyPeak: yearData.yearlyPeak[index],
          shareTC: yearData.shareTC[index],
          cycles: yearData.cycles[index],
          lifetime: yearData.lifetime[index],
        }));

        // Sort the combined list by the power property
        combinedList.sort((a, b) => a.power - b.power);

        const sortedxAxisList = combinedList.map((item) => item.power);
        const sortedRevenueMWList = combinedList.map((item) => item.revenueMW);
        const sortedProfitMWList = combinedList.map((item) => item.profitMW);
        const sortedRevenueMWListMinusTransport = combinedList.map((item) => item.revenueMWMinusTransport);

        const sortedRevenueList = combinedList.map((item) => item.revenue);
        const sortedProfitList = combinedList.map((item) => item.profit);
        const sortedRevenueListMinusTransport = combinedList.map((item) => item.revenueMinusTransport);
        const sortedYearlyPeakList = combinedList.map((item) => item.yearlyPeak);
        const sortedShareTCList = combinedList.map((item) => item.shareTC);
        const sortedCycles = combinedList.map((item) => item.cycles);
        const sortedLifetime = combinedList.map((item) => item.lifetime);

        //push to revenueMWList where key is the year and value is the sorted list

        revenueMWList[year] = sortedRevenueMWListMinusTransport;
        absRevenueList[year] = sortedRevenueListMinusTransport;
        xAxisListAll[year] = sortedxAxisList;

        const { RevenuePercentRelationConfig, intersectionX_temp } = GraphService.RevenuePercentRelation(
          sortedRevenueMWList,
          sortedProfitMWList,
          sortedRevenueMWListMinusTransport,
          sortedxAxisList,
          intersectionSelector,
          state
        );

        const { RevenueRelationConfig, intersectionY_temp } = GraphService.RevenueRelation(
          sortedRevenueMWList,
          sortedProfitMWList,
          sortedRevenueMWListMinusTransport,
          sortedxAxisList,
          intersectionX_temp,
          state
        );

        // Now that the data for this year is sorted, you can generate graph configurations for this year
        graphConfigByYear[year] = {
          // Extract the sorted lists
          absolutePrice: GraphService.AbsolutePrice(sortedRevenueList, sortedProfitList, sortedRevenueListMinusTransport, sortedxAxisList, state),
          ROCabsolutePrice: GraphService.RateOfChangePrice(
            sortedRevenueList,
            sortedProfitList,
            sortedRevenueListMinusTransport,
            sortedxAxisList,
            state
          ),
          revenuePercentRelation: RevenuePercentRelationConfig,
          revenueRelation: RevenueRelationConfig,
          yearlyPeakRelation: GraphService.YearlyPeakRelation(sortedYearlyPeakList, sortedxAxisList, state),
          ShareTCRelation: GraphService.ShareTCRelation(sortedShareTCList, sortedxAxisList, state),
          cyclesRelation: GraphService.CyclesGraph(sortedCycles, sortedLifetime, sortedxAxisList, state),
        };

        intersectionXByYear[year] = intersectionX_temp;
        intersectionYByYear[year] = intersectionY_temp;
      }

      const combinedXAxisList = Object.values(xAxisListAll)
        .flat() // Flatten all year arrays into one
        .filter((value, index, self) => self.indexOf(value) === index) // Filter out duplicates
        .sort((a, b) => a - b); // Sort the list

      const adjustRevenueLists = (revenueList) => {
        Object.keys(revenueList).forEach((year) => {
          const yearXValues = xAxisListAll[year];
          const adjustedYearData = combinedXAxisList.map((xValue) =>
            yearXValues.includes(xValue) ? revenueList[year][yearXValues.indexOf(xValue)] : null
          );
          revenueList[year] = adjustedYearData;
        });
      };

      adjustRevenueLists(revenueMWList);
      adjustRevenueLists(absRevenueList);

      if (Object.keys(graphConfigByYear).length > 1) {
        graphConfigByYear[localization.yearComparison] = {
          revenueMW: GraphService.generateLineConfig(
            revenueMWList,
            combinedXAxisList,
            state,
            localization.revenueMWComp,
            localization.revenueMWCompUnit
          ),
          revenueAbs: GraphService.generateLineConfig(
            absRevenueList,
            combinedXAxisList,
            state,
            localization.absrevenueComp,
            localization.revenueCompUnit
          ),
        };
      }

      setBatteryComparisonGraphConfig(graphConfigByYear);

      //--------------------------------------------------------------------------------------

      const batteryComparisonDataByYear = {};

      const taskIds = Object.keys(inputSolver);

      taskIds.forEach((taskIdI) => {
        const yearI = inputSolver[taskIdI].yearDataset;

        if (!batteryComparisonDataByYear[yearI]) {
          batteryComparisonDataByYear[yearI] = {
            chosenBattery: intersectionXByYear[yearI], // Get the intersectionX for the year
            chosenRevenueMW: intersectionYByYear[yearI], // Get the intersectionY for the year
            final_ratios: {},
          };
        }

        for (let j = taskIds.indexOf(taskIdI) + 1; j < taskIds.length; j++) {
          const taskIdJ = taskIds[j];

          const yearJ = inputSolver[taskIdJ].yearDataset;

          // Proceed only if both tasks are from the same year
          if (yearI !== yearJ) {
            continue;
          }

          const bessValueI = inputSolver[taskIdI].bess_ratio;
          const revenueMwI = calculatedExpensiveInfo[taskIdI].TotRevenueMW;

          const bessValueJ = inputSolver[taskIdJ].bess_ratio;
          const revenueMwJ = calculatedExpensiveInfo[taskIdJ].TotRevenueMW;

          // Avoid division by zero and self-comparison
          if (revenueMwI !== 0 && revenueMwJ !== 0 && bessValueI !== bessValueJ) {
            const ratio = Math.max(revenueMwI, revenueMwJ) / Math.min(revenueMwI, revenueMwJ);
            const [smallerBessValue, largerBessValue] = bessValueI < bessValueJ ? [bessValueI, bessValueJ] : [bessValueJ, bessValueI];
            const key = `${smallerBessValue}C vs ${largerBessValue}C`;

            batteryComparisonDataByYear[yearI].final_ratios[key] = ratio;
          }
        }
      });

      setBatteryComparisonData(batteryComparisonDataByYear);
    },
    [activeBatteryYear, intersectionSelector, inputSolver, calculatedExpensiveInfo, calculatedTransportCosts]
  );

  //--------------------------------HANDLERS-----------------------------------

  //Change day select
  const handleDaySelectChange = (event) => {
    let value = parseInt(event.target.value);
    value = Math.min(365, Math.max(1, value || 1)); // Ensure value is between 1 and 365

    setDaySelect(value);
  };

  const handleThresholdSelectChange = (event) => {
    let value = parseInt(event.target.value);
    value = Math.min(100, Math.max(0, value || 0)); // Ensure value is between 0 and 100

    setIntersectionSelector(value);
  };

  //Change day select with buttons
  const handleDayButtonClick = (increment) => {
    setDaySelect(Math.min(365, Math.max(1, daySelect + increment)));
  };

  //Change
  const handleThresholdButtonClick = (increment) => {
    setIntersectionSelector(Math.min(100, Math.max(0, intersectionSelector + increment)));
  };

  const handleSaveClick = () => {
    console.log("handleSaveClick");
    const date = new Date();
    const dateString = `${date.getFullYear()}${date.getMonth() + 1}${date.getDate()}${date.getHours()}${date.getMinutes()}${date.getSeconds()}`;
    const fileName = `Result_${dateString}.xlsx`;

    const wb = XLSX.utils.book_new();

    for (const taskID in resultsSolver) {
      let ws_data = [];
      let colOffset = 0;
      let colWidths = [];

      const sections = [
        { title: localization.exportTitle1, data: inputSolver[taskID] },
        { title: localization.exportTitle2, data: dataset[taskID] },
        { title: localization.exportTitle3, data: resultsSolver[taskID] },
        { title: localization.exportTitle4, data: calculatedTransportCosts[taskID] },
        { title: localization.exportTitle5, data: calculatedExpensiveInfo[taskID] },
      ];

      sections.forEach((section) => {
        const setColumnWidth = (str, colIndex) => {
          const length = str ? str.toString().length : 0;
          colWidths[colIndex] = Math.max(length, colWidths[colIndex] || 0);
        };

        // Add section title
        ws_data[0] = ws_data[0] || [];
        ws_data[0][colOffset] = section.title;

        // Initialize pointers for single values and list values
        let singleValueRow = 2;
        let listValueRow = 2;
        let currentCol = colOffset;
        const headers = Object.keys(section.data);

        let maxWidthKey = "";
        let maxWidthValue = "";

        // Handle single value-key pairs (place them side by side)
        headers.forEach((header) => {
          if (!Array.isArray(section.data[header])) {
            ws_data[singleValueRow] = ws_data[singleValueRow] || [];
            ws_data[singleValueRow][currentCol] = header;
            ws_data[singleValueRow][currentCol + 1] = section.data[header];
            singleValueRow++;

            if (header.toString().length > maxWidthKey.length) {
              maxWidthKey = header.toString();
              setColumnWidth(header, currentCol); // Update column width
            }

            if (section.data[header]) {
              if (section.data[header].toString().length > maxWidthValue.length) {
                maxWidthValue = section.data[header].toString();
                setColumnWidth(section.data[header], currentCol + 1); // Update column width
              }
            }
          }
        });

        //if there are no singular values, currentCol does not need to be added
        if (singleValueRow !== 2) {
          currentCol += 3;
        }

        // Handle list values (place them horizontally)
        let extraSpace = 1;
        headers.forEach((header) => {
          if (Array.isArray(section.data[header])) {
            extraSpace = 2;
            ws_data[listValueRow] = ws_data[listValueRow] || [];
            ws_data[listValueRow][currentCol] = header;
            const dataArray = section.data[header];

            //List data
            for (let i = 0; i < dataArray.length; i++) {
              ws_data[listValueRow + 1 + i] = ws_data[listValueRow + 1 + i] || [];
              ws_data[listValueRow + 1 + i][currentCol] = dataArray[i];
            }

            setColumnWidth(header, currentCol); // Update column width

            currentCol++;
          }
        });

        colOffset = currentCol + extraSpace;
      });

      const wsCols = colWidths.map((width) => ({ wch: width }));
      const ws = XLSX.utils.aoa_to_sheet(ws_data);
      // Additional code for styling, if needed
      ws["!cols"] = wsCols;
      XLSX.utils.book_append_sheet(wb, ws, inputSolver[taskID].label_scenario);
    }

    XLSX.writeFile(wb, fileName);
  };

  // Function to handle the results from the solver or fetched results
  const handleResults = (results) => {
    console.log("handleResults");

    setActiveTab("tab2");

    const results_model = results.model_variables;
    const inputs = results.inputs;
    const datasetResult = results.dataset;
    const taskID = results.taskID;

    // Ensure results, payload, and model_variables exist
    if (results && results_model && inputs && datasetResult) {
      setActiveTaskID(taskID);

      setDataset((prevResults) => ({
        ...prevResults,
        [taskID]: datasetResult,
      }));

      setInputSolver((prevResults) => ({
        ...prevResults,
        [taskID]: inputs,
      }));

      // Always update ResultsSolver with new results from the solver
      setResultsSolver((prevResults) => ({
        ...prevResults,
        [taskID]: results_model,
      }));

      setIsSolving(3);

      console.log("results filled");
    } else {
      console.error("Unexpected results structure received:", results);
    }
  };

  const handleExpandGraph = (config, type) => {
    if (config === null || config === undefined) {
      console.error("Graph config is null");
      return;
    }
    if (type === null) {
      console.error("Graph type is null");
      return;
    }

    config.type = type;
    setIsGraphExpanded(true);
    setExpandedGraphConfig(config);
  };

  //--------------------------------LISTENERS-----------------------------------

  // Check server status upon component mounting, first console log, and check for last results - true
  useEffect(() => {
    if (isLoading) {
      console.log("Rendering webapp");
      checkServerStatus(true);
    }
  }, [isLoading, checkServerStatus]);

  //check if allowed to solve based on changes in inputs
  useEffect(() => {
    checkIfAllowedToSolve(isServerRunning, inputValuesList, solver);
  }, [solver, checkIfAllowedToSolve, isServerRunning, inputValuesList]);

  //---------------------------RESULT LISTENERS-----------------------------

  //Listen when dataset is filled to show input datasets
  useEffect(() => {
    const hasDataset = Object.keys(dataset).length > 0;

    if (hasDataset) {
      setInputDatasetResults();
    }
  }, [dataset, setInputDatasetResults]);

  //Listen when results are filled to show transport costs and expensive info after solver is done
  useEffect(() => {
    const hasResults = Object.keys(resultsSolver).length > 0;
    const hasDataset = Object.keys(dataset).length > 0;

    // Check if all values in resultsSolver have at least one item
    if (hasResults && hasDataset) {
      const TCinfo = setTransportCostsResults();
      setExpensesResults(TCinfo);
    }
  }, [dataset, resultsSolver, setExpensesResults, setTransportCostsResults]);

  //--------------------------GRAPH LISTENERS----------------------------

  //Listen for changes and update input dataset charts
  useEffect(() => {
    const hasCalculatedMarketRenewables = Object.keys(calculatedMarketRenewables).length > 0;

    if (hasCalculatedMarketRenewables) {
      console.log("UPDATE input dataset CONFIG");
      let marketGraphConfigsByTaskId = {};
      for (let taskId in calculatedMarketRenewables) {
        const allDatasetFilled = Object.values(dataset).every((value) => value !== null);
        if (allDatasetFilled && dataset[taskId] !== undefined && dataset[taskId] !== null) {
          const newWindSolarChecked =
            inputSolver[taskId] && inputSolver[taskId].windSolarChecked !== undefined ? inputSolver[taskId].windSolarChecked : null;
          marketGraphConfigsByTaskId[taskId] = {
            priceIconfig: GraphService.PriceIchargeChart(dataset[taskId].price_i_take, dataset[taskId].price_i_feed, daySelect),
            congestionConfig: GraphService.CongestionChart(dataset[taskId].price_c, dataset[taskId].volume_c, daySelect),
            renGenConfig: GraphService.RenGenChart(
              dataset[taskId].renewable_generation,
              dataset[taskId].solar_generation,
              dataset[taskId].wind_generation,
              newWindSolarChecked,
              daySelect
            ),
          };
        }
      }
      setMarketGraphConfigs(marketGraphConfigsByTaskId);
    }
  }, [dataset, daySelect, calculatedMarketRenewables, inputSolver]); //when day or dataset changes, change

  useEffect(() => {
    const hasExpensiveInfo = Object.keys(calculatedExpensiveInfo).length > 0;

    if (hasExpensiveInfo) {
      console.log("UPDATE expenses CONFIG");
      let expenseGraphConfigsByTaskId = {};

      for (let taskId in calculatedExpensiveInfo) {
        const taskExpensiveInfo = calculatedExpensiveInfo[taskId];
        const taskInput = inputSolver[taskId];
        const taskResultsSolver = resultsSolver[taskId];

        const allValuesFilled = Object.values(taskExpensiveInfo).every((value) => value !== null);
        const allResultsFilled = Object.values(taskResultsSolver).every((value) => value !== null);

        if (allValuesFilled && allResultsFilled && dataset[taskId] !== undefined && dataset[taskId] !== null) {
          if (taskInput.transportCostType === 'week') {
            expenseGraphConfigsByTaskId[taskId] = {
              cumulRevenueConfig: GraphService.CumulAndRegularRevenueChart(
                taskExpensiveInfo.CumulativeRevenuePerWeek,
                taskExpensiveInfo.TotWeeklyRevenue,
                taskInput.transportCostType
              ),
              revenueprofit: GraphService.revenueProfitChart(taskResultsSolver.Revenue, taskResultsSolver.Profit_notc, daySelect),
              socConfig: GraphService.SoCChart(taskResultsSolver.soc, taskExpensiveInfo.nettoCharging, taskExpensiveInfo.nettoDischarging, daySelect),
              chargingGridRenConfig: GraphService.chargingGridRenewableChart(
                taskExpensiveInfo.ChargingGrid,
                taskExpensiveInfo.ChargingRenewable,
                taskExpensiveInfo.curtailment,
                dataset[taskId].renewable_generation,
                dataset[taskId].solar_generation,
                inputSolver[taskId].windSolarChecked,
                daySelect
              ),
              ImbalanceChargingConfig: GraphService.ChargingChart(
                taskResultsSolver.charge_i,
                taskResultsSolver.discharge_i,
                daySelect,
                localization.imbalance
              ),
              CongestionChargingConfig: GraphService.ChargingChart(
                taskResultsSolver.charge_c,
                taskResultsSolver.discharge_c,
                daySelect,
                localization.congestion
              ),
              revenuePowerMarkets: GraphService.RevenuePowerMarkets(
                taskExpensiveInfo.RevenueImbalance,
                taskExpensiveInfo.RevenueCongestion,
                taskExpensiveInfo.PowerImbalance,
                taskExpensiveInfo.PowerCongestion
              ),
            };
          }
          if (taskInput.transportCostType === 'month') {
            expenseGraphConfigsByTaskId[taskId] = {
              cumulRevenueConfig: GraphService.CumulAndRegularRevenueChart(
                taskExpensiveInfo.CumulativeRevenuePerMonth,
                taskExpensiveInfo.TotMonthlyRevenue,
                taskInput.transportCostType
              ),
              revenueprofit: GraphService.revenueProfitChart(taskResultsSolver.Revenue, taskResultsSolver.Profit_notc, daySelect),
              socConfig: GraphService.SoCChart(taskResultsSolver.soc, taskExpensiveInfo.nettoCharging, taskExpensiveInfo.nettoDischarging, daySelect),
              chargingGridRenConfig: GraphService.chargingGridRenewableChart(
                taskExpensiveInfo.ChargingGrid,
                taskExpensiveInfo.ChargingRenewable,
                taskExpensiveInfo.curtailment,
                dataset[taskId].renewable_generation,
                dataset[taskId].solar_generation,
                inputSolver[taskId].windSolarChecked,
                daySelect
              ),
              ImbalanceChargingConfig: GraphService.ChargingChart(
                taskResultsSolver.charge_i,
                taskResultsSolver.discharge_i,
                daySelect,
                localization.imbalance
              ),
              CongestionChargingConfig: GraphService.ChargingChart(
                taskResultsSolver.charge_c,
                taskResultsSolver.discharge_c,
                daySelect,
                localization.congestion
              ),
              revenuePowerMarkets: GraphService.RevenuePowerMarkets(
                taskExpensiveInfo.RevenueImbalance,
                taskExpensiveInfo.RevenueCongestion,
                taskExpensiveInfo.PowerImbalance,
                taskExpensiveInfo.PowerCongestion
              ),
            };
          }
        }
      }

      setExpenseGraphConfigs(expenseGraphConfigsByTaskId);
    }
  }, [calculatedExpensiveInfo, daySelect, resultsSolver, dataset, inputSolver]);

  useEffect(() => {
    //check if calculatedExpensiveInfo has at least one key
    const hasExpensiveInfo = Object.keys(calculatedExpensiveInfo).length > 0;

    if (hasExpensiveInfo) {
      //check inputSolver to check if power_output across all taskIds is different, if so perform battery comparison
      const hasDifferentPowerLevels = Object.values(inputSolver).some(
        (input) => input.power_output !== inputSolver[Object.keys(inputSolver)[0]].power_output && input.power_output !== 1
      );

      const hasDifferentSliderLevels = Object.values(inputSolver).some(
        (input) => input.bess_ratio !== inputSolver[Object.keys(inputSolver)[0]].bess_ratio && input.power_output !== 1
      );
      if (hasDifferentPowerLevels) {
        setBatteryComparisonResults(1);
      } else if (hasDifferentSliderLevels) {
        setBatteryComparisonResults(2);
      } else {
        console.log("No battery comparison needed");
      }
    }
  }, [calculatedExpensiveInfo, inputSolver, intersectionSelector, setBatteryComparisonResults]);

  // Call this function to set the initial size and also on window resize, to resize graphs
  useEffect(() => {
    GraphService.updateChartJSFontSize();
    window.addEventListener("resize", GraphService.updateChartJSFontSize);

    // Cleanup the event listener when the component unmounts
    return () => {
      window.removeEventListener("resize", GraphService.updateChartJSFontSize);
    };
  }, []);

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="container">
      {isGraphExpanded && (
        <>
          {/*TODO: table next to graph and general info about the graph*/}
          <div className="graph-overlay">
            <button className="close-button" onClick={() => setIsGraphExpanded(false)}>
              {localization.closeButton}
            </button>
            <div className="expanded-graph">
              {expandedGraphConfig.type === "Bar" ? (
                <Bar data={expandedGraphConfig.data} options={expandedGraphConfig.options} />
              ) : (
                <Line data={expandedGraphConfig.data} options={expandedGraphConfig.options} />
              )}
            </div>
          </div>
        </>
      )}

      <header className="header">
        <div className="logo-container">
          <img src="cablepooling/img/Ventolines_Logo.png" alt="Ventolines Logo" />
        </div>
        <div className="title-container">{localization.title}</div>
        <div className="status-container">
          <div className="server_input">
            {isServerRunning ? null : <img src="cablepooling/img/reload.png" alt="Reload" onClick={checkServerStatus} className="reload-icon" />}
            {localization.serverstatus}
            <strong>
              <span className={`status ${isServerRunning ? "online" : "offline"}`}>{isServerRunning ? "ONLINE" : "OFFLINE"}</span>
            </strong>
          </div>
          <div className="version">
            {localization.VersionPre} <strong>{localization.Version}</strong>
            {localization.author}
          </div>
        </div>
      </header>

      <div className="content-container">
        <InputBox
          inputValuesList={inputValuesList}
          setInputValuesList={setInputValuesList}
          isModelImported={isModelImported}
          setIsModelImported={setIsModelImported}
          isSolving={isSolving}
          setIsSolving={setIsSolving}
          runStatus={runStatus}
          setRunStatus={setRunStatus}
          sessionId={sessionId}
          setSessionId={setSessionId}
          handleResults={handleResults}
          checkIfAllowedToSolve={checkIfAllowedToSolve}
          isServerRunning={isServerRunning}
          resetAll={resetAll}
          handleSaveClick={handleSaveClick}
          fetchData={fetchData}
          setFetchData={setFetchData}
          setDataset={setDataset}
          setSolver={setSolver}
          solver={solver}
          resultSolver={resultsSolver}
          setActiveTaskID={setActiveTaskID}
          setInputSolver={setInputSolver}
          setIsServerRunning={setIsServerRunning}
        />

        <ResultBox
          inputSolver={inputSolver}
          calculatedMarketRenewables={calculatedMarketRenewables}
          marketGraphConfigs={marketGraphConfigs}
          calculatedTransportCosts={calculatedTransportCosts}
          calculatedExpensiveInfo={calculatedExpensiveInfo}
          expenseGraphConfigs={expenseGraphConfigs}
          daySelect={daySelect}
          setActiveResultsTab={setActiveResultsTab}
          activeResultsTab={activeResultsTab}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setActiveTaskID={setActiveTaskID}
          activeTaskID={activeTaskID}
          handleExpandGraph={handleExpandGraph}
          handleDayButtonClick={handleDayButtonClick}
          handleDaySelectChange={handleDaySelectChange}
          batteryComparisonGraphConfig={batteryComparisonGraphConfig}
          batteryComparisonData={batteryComparisonData}
          dataset={dataset}
          intersectionSelector={intersectionSelector}
          handleThresholdButtonClick={handleThresholdButtonClick}
          handleThresholdSelectChange={handleThresholdSelectChange}
          setActiveBatteryYear={setActiveBatteryYear}
          activeBatteryYear={activeBatteryYear}
          transportCostsGraphConfig={transportCostsGraphConfig}
        />
      </div>
    </div>
  );
}

export default WebApp;
