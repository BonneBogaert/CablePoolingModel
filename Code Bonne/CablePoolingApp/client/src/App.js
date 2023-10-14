import React, { useCallback, useEffect, useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import * as XLSX from "xlsx";
import GraphService from "./components/GraphService";
import InputBox from "./components/InputBox";
import ResultBox from "./components/ResultBox";
import { computeShare, sumIgnoreNull } from "./utils";

// Style imports
import "./styles/style_button.css";
import "./styles/style_overlay.css";
import "./styles/style_slider.css";
import "./styles/style_tab.css";
import "./styles/style_text.css";
import "./styles/styles.css";

//Format doc
//Shift + Alt + F

// TODO: v1.0
//use enum with session statusses
//Save run info, elapsed time, solver time, way of solving, size of payload, etc.
//Save run to specific folder
//ENTSO-E fetch data automatically, no need for column 1,2 then
//finding different solvers
//import sheets with cell values instead of names?
//Status codes for API requests
//Calendar instead of dayselect
//Serialize payload?

//TODO: v1.1
//add more solvers
//When clicking solve, check wether all fields are valid types
//license file solver local

//TODO: v2.0
//Translate to dutch button
//documentation button (link to github?)
//dropdown button icon
//empty template excel to download to get format
//double click start_services.cmd to start server

//TODO: v3.0
//load defaults for battery park dropdown?
//load previous simulations

//Vragen Gijs
//GOPACS 1 maand mist voor price data may
//What about GOPACS overwrite?? 04/01/2022, which voltage levels do i take
//53 Weeks? 2022
// Getallen: revenue per MW – los revenue uit opladen per MW & los revenue uit ontladen per MW, i dat niet gwn hetwelfde 2 keer 56 MW?

//600h norm which energy? sum of grid charging times 4?

// The main component for the web application
function WebApp() {
  //-------------------------------STATES---------------------------------------
  //TODO: placeholders numbers
  const inputValuesTemplate = {
    // Input fields for the battery parameters
    batteryparams: [
      { label: "Efficiency (%) (Single trip)", placeholder: "0.922", value: "" },
      { label: "Power output (MW)", placeholder: "56", value: "" },
      { label: "Charge cost (€/MWh)", placeholder: "41.79", value: "" },
      { label: "Discharge cost (€/MWh)", placeholder: "41.79", value: "" },
      { label: "Curtailment cost (€/MWh)", placeholder: "74.48", value: "" },
      { label: "KWcontract costs (€/kW)", placeholder: "", value: "" },
      { label: "KWmax cost (€/kW)", placeholder: "", value: "" },
      { label: "Fixed Charge (€/Year)", placeholder: "", value: "" },
      { label: "Total cycles", placeholder: "7000", value: "" },
      { label: "Net connection (MW)", placeholder: "200", value: "" },
    ],
    // Slider value for the battery ratio
    sliderValue: 0.5,
    // States for data fetched from the Excel file
    dataset: {
      timesteps: null,
      price_i_charge: null,
      price_i_discharge: null,
      price_c: null,
      volume_c: null,
      wind_generation: null,
      renewable_generation: null,
      solar_generation: null,
      weekly_intervals_int: null,
    },
    // State for the solver
    YearDataset: null,
  };
  const [inputValuesList, setInputValuesList] = useState([inputValuesTemplate]);

  //Objects
  const [fetchData, setFetchData] = useState(null); //Object with fetched data from the server

  //Booleans
  const [isModelImported, setIsModelImported] = useState([false]); //State to track if the model is imported
  const [isServerRunning, setIsServerRunning] = useState(false); //State to track if the server is running
  const [isLoading, setIsLoading] = useState(true); //State to track if the server is loading
  const [isGraphExpanded, setIsGraphExpanded] = useState(false); //State to track if the graph is expanded full-screen
  const [windSolarChecked, setWindSolarChecked] = useState([[true, true]]); //State to track if wind and solar are checked, [Wind, Solar]
  const [solver, setSolver] = useState("gurobi"); //State to track which solver is selected

  //States for the solver
  const [isSolving, setIsSolving] = useState(0); //0 = not allowed, 1 = allowed, 2 = solving, 3 = solved, 4 = error, 5 = cancelling

  //Strings
  const [activeTab, setActiveTab] = useState("tab1"); // Track active results tab, default is first one
  const [activeResultsTab, setActiveResultsTab] = useState("tab1"); // Track active results tab, default is first one
  const [runStatus, setRunStatus] = useState(null); //Solver status text

  //Integers
  const [daySelect, setDaySelect] = useState(1); // Check which date is selected

  //IDs
  const [sessionId, setSessionId] = useState(null); //Session id of the solver in backend for this front end session
  const [activeTaskID, setActiveTaskID] = useState(null); //Active task ID for shown data

  const [expandedGraphConfig, setExpandedGraphConfig] = useState(null); //Graph config for expanded graph

  //-----------------------------RESULTS BY TASKID------------------------------------
  const [inputSolver, setInputSolver] = useState({}); //inputs for different scenarios
  const [dataset, setDataset] = useState({});
  // Raw results from solver
  const [resultsSolver, setResultsSolver] = useState({});
  //Calculated values, market & renewables
  const [calculatedMarketRenewables, setCalculatedMarketRenewables] = useState({});
  //Market Graph configurations
  const [marketGraphConfigs, setMarketGraphConfigs] = useState({});
  //Calculated values, transport costs
  const [calculatedTransportCosts, setCalculatedTransportCosts] = useState({});
  //Calculated values, expensive info
  const [calculatedExpensiveInfo, setCalculatedExpensiveInfo] = useState({});
  //Expense Graph configurations
  const [expenseGraphConfigs, setExpenseGraphConfigs] = useState({});
  //Battery Comparison configurations
  const [batteryComparisonGraphConfig, setBatteryComparisonGraphConfig] = useState({});

  //-------------------------------FUNCTIONS------------------------------------

  //Check these states to enable solve button
  const checkIfAllowedToSolve = useCallback(
    (newWindSolarChecked, newIsServerRunning, newList) => {
      let atLeastOneChecked = false;
      newWindSolarChecked.forEach((singleWindSolarChecked) => {
        atLeastOneChecked = (singleWindSolarChecked ?? singleWindSolarChecked).some((isChecked) => isChecked);

        if (!atLeastOneChecked) {
          return;
        }
      });

      let allParamsValid = false;
      newList.forEach((inputValues) => {
        allParamsValid = inputValues.batteryparams.every((param) => {
          return (!isNaN(parseFloat(param.value)) && isFinite(param.value)) || (!isNaN(parseFloat(param.placeholder)) && isFinite(param.placeholder));
        });
        if (!allParamsValid) {
          return;
        }
      });

      let areAllModelImported = false;
      isModelImported.forEach((singleIsModelImported) => {
        areAllModelImported = singleIsModelImported;
        if (!areAllModelImported) {
          return;
        }
      });

      /*if (!newIsServerRunning) {
        checkServerStatus(false);
      }*/

      if (areAllModelImported && solver && newIsServerRunning && atLeastOneChecked && allParamsValid) {
        if (isSolving === 0) {
          setIsSolving(1);
        }
      } else {
        setIsSolving(0);
      }
    },
    [solver, isModelImported, isSolving]
  );

  // Function to check the server status
  const checkServerStatus = useCallback(
    (needsToFetch) => {
      console.log("rendering webapp");

      fetch("/cablepooling/get_state")
        .then((response) => {
          if (response.status === 200) {
            return response.json();
          } else {
            throw new Error("Server is not reachable.");
          }
        })
        .then((data) => {
          if (data.state && data.state === "running") {
            console.log("Server is running.");
            setIsLoading(false);
            setIsServerRunning(true);

            checkIfAllowedToSolve(windSolarChecked, true, inputValuesList);

            if (needsToFetch) {
              fetchResults();
            }
          } else {
            console.log("Server is not running.");

            setIsLoading(false);
          }
        })
        .catch((error) => {
          console.log("Error:", error);
          setIsLoading(false);
        });
    },
    [checkIfAllowedToSolve, inputValuesList, windSolarChecked]
  );

  const resetAll = () => {
    console.log("resetAll");
    setDataset({});
    setActiveTaskID(null);
    setMarketGraphConfigs({});
    setCalculatedMarketRenewables({});
    setExpandedGraphConfig({});
    setInputSolver({});
    setResultsSolver({});
    setCalculatedTransportCosts({});
    setCalculatedExpensiveInfo({});
    setExpenseGraphConfigs({});
    setBatteryComparisonGraphConfig({});
  };

  // Function to fetch the last results from the server (not needing to run every time)
  const fetchResults = () => {
    //get last results to test with
    fetch("/cablepooling/get_last_results")
      .then((response) => {
        if (!response.ok) {
          return null;
        }
        return response.json();
      })
      .then((data) => {
        if (data !== null && (data.error === null || data.error === undefined) && Object.keys(data).length > 0) {
          console.log("Last results found.");
          setFetchData(data);
        } else {
          console.log("No last results found.");
        }
      });
  };

  //Show first tab about market and renewables from imported model, solving not necesarry, only input data
  const setMarketRenewables = useCallback(() => {
    console.log("setMarketRenewables");

    let calculatedMarketRenewablesByTaskId = {};

    for (let taskId in dataset) {
      const taskDataset = dataset[taskId];

      // Perform calculations and set the calculatedMarketRenewables state
      const maxPrice = Math.max(Math.max(...taskDataset.price_i_charge), Math.max(...taskDataset.price_i_discharge));
      const minPrice = Math.min(Math.min(...taskDataset.price_i_charge), Math.min(...taskDataset.price_i_discharge));

      const validPriceC = taskDataset.price_c.filter((value) => value !== null && value !== undefined);
      const maxPriceC = validPriceC.length > 0 ? Math.max(...validPriceC) : 0;
      const minPriceC = validPriceC.length > 0 ? Math.min(...validPriceC) : 0;
      const occurancePriceC = (100 * validPriceC.length) / taskDataset.price_c.length;

      const maxRenGen = Math.max(...taskDataset.renewable_generation);
      const minRenGen = Math.min(...taskDataset.renewable_generation);
      const averageRenGen = taskDataset.renewable_generation.reduce((a, b) => a + b, 0) / taskDataset.renewable_generation.length;

      // Create a graph config for this taskId.
      calculatedMarketRenewablesByTaskId[taskId] = {
        imbalanceDetails: [maxPrice, minPrice],
        congestionDetails: [maxPriceC, minPriceC, occurancePriceC],
        renGenDetails: [maxRenGen, minRenGen, averageRenGen],
      };
    }

    setCalculatedMarketRenewables(calculatedMarketRenewablesByTaskId);
  }, [dataset]);

  //Show second tab about transport costs from imported model, also show charge peak graph
  const setTransportAndShares = useCallback(() => {
    console.log("setTransportAndShares");

    // Initialize an object to hold the calculated transport costs for each taskId.
    let calculatedTransportCostsByTaskId = {};

    // Loop through each taskId in resultsSolver.
    for (let taskId in resultsSolver) {
      // Retrieve the results for this taskId.
      const taskResults = resultsSolver[taskId];
      const taskInput = inputSolver[taskId];

      const charge_peak = taskResults.grid_charge_peak;
      const KWContract = charge_peak * taskInput.KWcontract_costs * 1000;

      const charge_peak_week_temp = taskResults.grid_max_charge_peak.map((value) => value * 1000);
      const totalChargePeakWeek_temp = charge_peak_week_temp.reduce((a, b) => a + b, 0);
      const KWMax_week = charge_peak_week_temp.map((value) => value * taskInput.KWmax_costs);

      const totalKWMax_temp = KWMax_week.reduce((a, b) => a + b, 0);

      const vastrecht_temp = taskInput.fixedcharge;

      const TotTransport_temp = KWContract + totalKWMax_temp + vastrecht_temp;

      //hypotethical
      const max_KWMax_potential_temp = Math.max(...KWMax_week) * 52;
      const max_KWContract_potential_temp = KWContract;
      const max_transportcosts_potential = max_KWMax_potential_temp + max_KWContract_potential_temp + vastrecht_temp;
      const peak_size_potential = Math.max(...charge_peak_week_temp) / 1000;

      //max possible transport costs
      const max_KWMax_possible = taskInput.power_output * taskInput.KWmax_costs * 1000 * 52;
      const max_KWContract_possible = taskInput.power_output * taskInput.KWcontract_costs * 1000;
      const max_transportcosts_possible = max_KWMax_possible + max_KWContract_possible + vastrecht_temp;

      //KWMax costs reduced due to weeks of lower grid charge
      const KWMaxcostsreduceddueto_temp = max_KWMax_potential_temp - totalKWMax_temp;

      calculatedTransportCostsByTaskId[taskId] = {
        KWContract: [KWContract, computeShare(KWContract, TotTransport_temp)],
        KWMax: KWMax_week,
        totalKWMax: [totalKWMax_temp, computeShare(totalKWMax_temp, TotTransport_temp)],
        Charge_peak_week: charge_peak_week_temp,
        TotVastrecht: [vastrecht_temp, computeShare(vastrecht_temp, TotTransport_temp)],
        totalChargePeakWeek: totalChargePeakWeek_temp,
        TotTransport: [TotTransport_temp, computeShare(TotTransport_temp, max_transportcosts_possible)],
        PotKWMax: max_KWMax_potential_temp,
        MaxPeak: Math.max(...charge_peak_week_temp),
        MaxKWMax: Math.max(...KWMax_week),

        PossibleKWMax: [max_KWMax_possible, computeShare(max_KWMax_possible, max_transportcosts_possible)],
        PossibleKWContract: [max_KWContract_possible, computeShare(max_KWContract_possible, max_transportcosts_possible)],
        PossibleTotTransport: max_transportcosts_possible,

        PotentialKWMax: [max_KWMax_potential_temp, computeShare(max_KWMax_potential_temp, max_transportcosts_potential)],
        PotentialKWContract: [max_KWContract_potential_temp, computeShare(max_KWContract_potential_temp, max_transportcosts_potential)],
        PotentialTotTransport: max_transportcosts_potential,
        PotentialPeakSize: peak_size_potential,

        KWMaxcostsreduceddueto: KWMaxcostsreduceddueto_temp,

        graphLabel: taskInput.label,
      };
    }

    // Now you can set the calculated values.
    setCalculatedTransportCosts(calculatedTransportCostsByTaskId);

    return calculatedTransportCostsByTaskId;
  }, [inputSolver, resultsSolver]);

  //Show third tab about expensive info from imported model
  const setComputedResults = useCallback(
    (allTransportInfo) => {
      console.log("setComputedResults");

      let computedResultsByTaskId = {};

      for (let taskId in resultsSolver) {
        const taskResults = resultsSolver[taskId];
        const taskInput = inputSolver[taskId];

        // Your existing logic to compute various metrics, adjusted to use taskResults instead of resultsSolver
        const total_revenue_temp = sumIgnoreNull(taskResults.Revenue);
        const total_revenue_MW_temp = total_revenue_temp / taskInput.power_output;
        const total_profits_temp = sumIgnoreNull(taskResults.Profit_notc) - allTransportInfo[taskId].TotTransport[0];
        const total_costs_temp = total_revenue_temp - total_profits_temp;

        const totCycles_temp =
          (sumIgnoreNull(taskResults.charge_i) +
            sumIgnoreNull(taskResults.discharge_i) +
            sumIgnoreNull(taskResults.charge_c) +
            sumIgnoreNull(taskResults.discharge_c)) /
          ((taskInput.power_output * 2 * 4) / taskInput.Bess_value);

        //Lifespan battery
        const totLifespan_temp = taskInput.tot_cycles / totCycles_temp;

        //Power Imbalance && Congestion
        const PowerImbalance_temp = sumIgnoreNull(taskResults.charge_i) + sumIgnoreNull(taskResults.discharge_i);
        const PowerCongestion_temp = sumIgnoreNull(taskResults.charge_c) + sumIgnoreNull(taskResults.discharge_c);
        const totalPower = PowerImbalance_temp + PowerCongestion_temp;

        //Revenue Imbalance && Congestion
        const RevenueImbalance_temp = sumIgnoreNull(taskResults.Income_Price_I);
        const RevenueCongestion_temp = sumIgnoreNull(taskResults.Income_Price_C);

        //charging source
        const renewableGeneration = dataset[taskId].renewable_generation;

        const chargingGridtemp = taskResults.charge_i.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.charge_c[index] || 0;
          const dischargeI = taskResults.discharge_i[index] || 0;
          const dischargeC = taskResults.discharge_c[index] || 0;

          // If there is no charging activity, return 0.
          if (chargeI === 0 && chargeC === 0) {
            return 0;
          }

          // Calculate total charging need.
          let totalChargeNeed = chargeI + chargeC - dischargeI - dischargeC;
          //check if total charge need is negative, then return 0
          if (totalChargeNeed < 0) {
            totalChargeNeed = 0;
          }

          // Check if renewable generation can fulfill the charge need.
          if (totalChargeNeed <= renewableGeneration[index]) {
            return 0; // The grid doesn't need to supply anything.
          }

          // If renewable generation is not sufficient, charge the remaining from the grid., negative
          return renewableGeneration[index] - totalChargeNeed;
        });

        const ChargingRenewable = taskResults.charge_i.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.charge_c[index] || 0;
          const dischargeI = taskResults.discharge_i[index] || 0;
          const dischargeC = taskResults.discharge_c[index] || 0;

          if (chargeI === 0 && chargeC === 0) {
            return 0;
          }

          let totalChargeNeed = chargeI + chargeC - dischargeI - dischargeC;

          if (totalChargeNeed < 0) {
            totalChargeNeed = 0;
          }

          if (totalChargeNeed <= renewableGeneration[index]) {
            return totalChargeNeed;
          }

          return renewableGeneration[index];
        });

        let cumulativeRevenuePerMW = 0;
        const cumulativeRevenuePerWeek = [];
        const TotWeeklyRevenue = [];
        for (let i = 0; i < taskResults.Revenue.length; i += 672) {
          const chunk = taskResults.Revenue.slice(i, i + 672);
          const weeklyRevenue = chunk.reduce((acc, curr) => acc + curr, 0);

          const weeklyRevenuetemp = weeklyRevenue / taskInput.power_output;

          TotWeeklyRevenue.push(weeklyRevenuetemp);
          cumulativeRevenuePerMW += weeklyRevenuetemp;

          cumulativeRevenuePerWeek.push(cumulativeRevenuePerMW);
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

        computedResultsByTaskId[taskId] = {
          TotRevenue: total_revenue_temp,
          TotRevenueMW: total_revenue_MW_temp,
          TotProfits: [total_profits_temp, computeShare(total_profits_temp, total_revenue_temp)],
          TotCosts: [total_costs_temp, computeShare(total_costs_temp, total_revenue_temp)],

          TotCurtailment: [curtailmentCosttemp, computeShare(curtailmentCosttemp, total_costs_temp)],
          TotChargingCost: [chargingCosttemp, computeShare(chargingCosttemp, total_costs_temp)],
          TotChargingICost: [chargingICosttemp, computeShare(chargingICosttemp, chargingCosttemp)],
          TotChargingCCost: [chargingCCosttemp, computeShare(chargingCCosttemp, chargingCosttemp)],
          TotDischargingCost: [disChargingCosttemp, computeShare(disChargingCosttemp, total_costs_temp)],
          TotDischargingICost: [disChargingICosttemp, computeShare(disChargingICosttemp, disChargingCosttemp)],
          TotDischargingCCost: [disChargingCCosttemp, computeShare(disChargingCCosttemp, disChargingCosttemp)],

          TotTransportCost: [transportCosttemp, computeShare(transportCosttemp, total_costs_temp)],

          TotCycles: totCycles_temp,
          TotLifespan: totLifespan_temp,
          RevenueImbalance: [RevenueImbalance_temp, computeShare(RevenueImbalance_temp, total_revenue_temp)],
          RevenueCongestion: [RevenueCongestion_temp, computeShare(RevenueCongestion_temp, total_revenue_temp)],
          PowerImbalance: [PowerImbalance_temp, computeShare(PowerImbalance_temp, totalPower)],
          PowerCongestion: [PowerCongestion_temp, computeShare(PowerCongestion_temp, totalPower)],
          ChargingGrid: chargingGridtemp,
          ChargingRenewable: ChargingRenewable,
          CumulativeRevenuePerWeek: cumulativeRevenuePerWeek,
          TotWeeklyRevenue: TotWeeklyRevenue,
        };
      }

      // Once you have computed all results for each taskId, set the state.
      setCalculatedExpensiveInfo(computedResultsByTaskId);
    },
    [dataset, resultsSolver, inputSolver]
  );

  const setBatteryComparison = useCallback(() => {
    console.log("setBatteryComparison");

    const powerList_temp = [];
    const revenueList_temp = [];
    const RevenueListMinusTransport = [];
    const yearlyPeak_temp = [];
    const shareTC_temp = [];

    for (let taskId in inputSolver) {
      powerList_temp.push(parseFloat(inputSolver[taskId].power_output));

      const taskExpensiveInfo = calculatedExpensiveInfo[taskId];
      revenueList_temp.push(taskExpensiveInfo.TotRevenueMW);

      const taskInput = inputSolver[taskId];
      RevenueListMinusTransport.push(taskExpensiveInfo.TotRevenueMW - taskExpensiveInfo.TotTransportCost[0] / taskInput.power_output);

      const taskTransportInfo = calculatedTransportCosts[taskId];
      yearlyPeak_temp.push(taskTransportInfo.PotentialPeakSize);

      shareTC_temp.push(taskTransportInfo.TotTransport[1]);
    }

    // Combine the two lists into an array of objects, each having a power and a revenue property
    const combinedList = powerList_temp.map((power, index) => ({
      power,
      revenue: revenueList_temp[index],
      revenueMinusTransport: RevenueListMinusTransport[index],
      yearlyPeak: yearlyPeak_temp[index],
      shareTC: shareTC_temp[index],
    }));

    // Sort the combined list by the power property
    combinedList.sort((a, b) => a.power - b.power);

    // Extract the sorted lists
    const sortedPowerList = combinedList.map((item) => item.power);
    const sortedRevenueList = combinedList.map((item) => item.revenue);
    const sortedRevenueListMinusTransport = combinedList.map((item) => item.revenueMinusTransport);
    const sortedYearlyPeakList = combinedList.map((item) => item.yearlyPeak);
    const sortedShareTCList = combinedList.map((item) => item.shareTC);

    setBatteryComparisonGraphConfig({
      revenuePowerRelation: GraphService.RevenuePowerRelation(sortedRevenueList, sortedRevenueListMinusTransport, sortedPowerList),
      yearlyPeakPowerRelation: GraphService.YearlyPeakPowerRelation(sortedYearlyPeakList, sortedPowerList),
      ShareTCRelation: GraphService.ShareTCPowerRelation(sortedShareTCList, sortedPowerList),
    });
  }, [calculatedExpensiveInfo, inputSolver, calculatedTransportCosts]);

  // Function to handle the results from the solver or fetched results
  const handleResults = (results) => {
    console.log("handleResults");

    const results_model = results.model_variables;
    const inputs = results.inputs;
    const datasetResult = results.dataset;
    const taskID = results.taskID;

    // Ensure results, payload, and model_variables exist
    if (results && results_model && inputs && datasetResult) {
      if (activeTaskID !== taskID) {
        setActiveTaskID(taskID);
      }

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

      console.log("results filled");
    } else {
      console.error("Unexpected results structure received:", results);
    }
  };

  const expandGraph = (config, type) => {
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

  //Change day select
  const handleDaySelectChange = (event) => {
    let value = parseInt(event.target.value);
    value = Math.min(365, Math.max(1, value || 1)); // Ensure value is between 1 and 365

    setDaySelect(value);
  };

  //Change day select with buttons
  const handleDayButtonClick = (increment) => {
    setDaySelect(Math.min(365, Math.max(1, daySelect + increment)));
  };

  const handleSaveClick = () => {
    console.log("handleSaveClick");
    // Generate a unique file name based on the date
    const date = new Date();
    const dateString = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}_${date.getHours()}-${date.getMinutes()}-${date.getSeconds()}`;
    const fileName = `Result_Solver_${dateString}.xlsx`;

    // Create a workbook
    const wb = XLSX.utils.book_new();

    // Initialize an empty array for the worksheet data
    const ws_data = [];

    // Create headers based on the keys in resultsSolver
    const headers = Object.keys(resultsSolver[activeTaskID]);
    ws_data.push(headers);

    // Get the length of the longest array in resultsSolver
    const maxRows = Math.max(...headers.map((h) => (Array.isArray(resultsSolver[activeTaskID][h]) ? resultsSolver[activeTaskID][h].length : 0)));

    // Fill in the worksheet data
    for (let i = 0; i < maxRows; i++) {
      const row = headers.map((h) => (resultsSolver[activeTaskID][h][i] !== undefined ? resultsSolver[activeTaskID][h][i] : ""));
      ws_data.push(row);
    }

    // Create a worksheet and append to workbook
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    XLSX.utils.book_append_sheet(wb, ws, "Results");

    // Use XLSX.writeFile to trigger a client-side download
    XLSX.writeFile(wb, fileName);
  };

  //--------------------------------LISTENERS-----------------------------------

  // Check server status upon component mounting
  useEffect(() => {
    if (isLoading) checkServerStatus(true);
  }, [isLoading, checkServerStatus]);

  //Check when solver is selected to enable the solve button whenver the solve selector is changed
  useEffect(() => {
    checkIfAllowedToSolve(windSolarChecked, isServerRunning, inputValuesList);
  }, [solver, checkIfAllowedToSolve, isServerRunning, windSolarChecked, inputValuesList]);

  //Listen when dataset is filled to show market and renewables
  useEffect(() => {
    const hasDataset = Object.keys(dataset).length > 0;

    if (hasDataset) {
      setMarketRenewables();
    }
  }, [dataset, setMarketRenewables]);

  //Listen when results are filled to show transport costs and expensive info after solver is done
  useEffect(() => {
    const hasResults = Object.keys(resultsSolver).length > 0;
    const hasDataset = Object.keys(dataset).length > 0;

    // Check if all values in resultsSolver have at least one item
    if (hasResults && hasDataset) {
      const TCinfo = setTransportAndShares();
      setComputedResults(TCinfo);
    }
  }, [dataset, resultsSolver, setComputedResults, setTransportAndShares]);

  //Listen for changes and update market charts
  useEffect(() => {
    let marketGraphConfigsByTaskId = {};

    for (let taskId in calculatedMarketRenewables) {
      const allDatasetFilled = Object.values(dataset).every((value) => value !== null);
      if (allDatasetFilled) {
        marketGraphConfigsByTaskId[taskId] = {
          priceIconfig: GraphService.PriceIchargeChart(dataset[taskId].price_i_charge, dataset[taskId].price_i_discharge, daySelect),
          congestionConfig: GraphService.CongestionChart(dataset[taskId].price_c, dataset[taskId].volume_c, daySelect),
          renGenConfig: GraphService.RenGenChart(dataset[taskId].renewable_generation, dataset[taskId].solar_generation, daySelect),
        };
      }
    }
    setMarketGraphConfigs(marketGraphConfigsByTaskId);
  }, [dataset, daySelect, calculatedMarketRenewables]); //when day or dataset changes, change

  useEffect(() => {
    let expenseGraphConfigsByTaskId = {};

    for (let taskId in calculatedExpensiveInfo) {
      const taskExpensiveInfo = calculatedExpensiveInfo[taskId];
      const taskResultsSolver = resultsSolver[taskId];

      const allValuesFilled = Object.values(taskExpensiveInfo).every((value) => value !== null);
      const allResultsFilled = Object.values(taskResultsSolver).every((value) => value !== null);

      if (allValuesFilled && allResultsFilled) {
        expenseGraphConfigsByTaskId[taskId] = {
          cumulRevenueConfig: GraphService.CumulAndRegularRevenueChart(
            taskExpensiveInfo.CumulativeRevenuePerWeek,
            taskExpensiveInfo.TotWeeklyRevenue
          ),

          revenueprofit: GraphService.revenueProfitChart(taskResultsSolver.Revenue, taskResultsSolver.Profit_notc, daySelect),
          socConfig: GraphService.SoCChart(taskResultsSolver.soc, daySelect),
          ImbalanceChargingConfig: GraphService.ChargingChart(taskResultsSolver.charge_i, taskResultsSolver.discharge_i, daySelect, "Imbalance"),
          CongestionChargingConfig: GraphService.ChargingChart(taskResultsSolver.charge_c, taskResultsSolver.discharge_c, daySelect, "Congestion"),
          chargingGridRenConfig: GraphService.chargingGridRenewableChart(
            taskExpensiveInfo.ChargingGrid,
            taskExpensiveInfo.ChargingRenewable,
            dataset[taskId].renewable_generation,
            daySelect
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

    setExpenseGraphConfigs(expenseGraphConfigsByTaskId);
  }, [calculatedExpensiveInfo, daySelect, resultsSolver, dataset]);

  useEffect(() => {
    //check inputSolver to check if power_output across all taskIds is different, if so perform battery comparison
    const hasDifferentPowerLevels = Object.values(inputSolver).some(
      (input) => input.power_output !== inputSolver[Object.keys(inputSolver)[0]].power_output
    );

    //check if calculatedExpensiveInfo has at least one key
    const hasExpensiveInfo = Object.keys(calculatedExpensiveInfo).length > 0;

    if (hasDifferentPowerLevels && hasExpensiveInfo) {
      setBatteryComparison();
    }
  }, [calculatedExpensiveInfo, setBatteryComparison, inputSolver]);

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="container">
      {isGraphExpanded && (
        <>
          <div className="graph-overlay">
            <button className="close-button" onClick={() => setIsGraphExpanded(false)}>
              X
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
        <div className="title-container">Cable Pooling Model</div>
        <div className="status-container">
          <div className={`server_input ${isServerRunning ? "online" : "offline"}`}>
            <strong>
              Server status: <span className="status">{isServerRunning ? "ONLINE" : "OFFLINE"}</span>
            </strong>
          </div>
          <div className="version">
            Version <strong>1.0</strong> by Bonne Bogaert
          </div>
        </div>
      </header>

      <div className="content-container">
        <InputBox
          inputValuesTemplate={inputValuesTemplate}
          inputValuesList={inputValuesList}
          setInputValuesList={setInputValuesList}
          isModelImported={isModelImported}
          setIsModelImported={setIsModelImported}
          windSolarChecked={windSolarChecked}
          setWindSolarChecked={setWindSolarChecked}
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
          expandGraph={expandGraph}
          handleDayButtonClick={handleDayButtonClick}
          handleDaySelectChange={handleDaySelectChange}
          batteryComparisonGraphConfig={batteryComparisonGraphConfig}
          resultSolver={resultsSolver}
          dataset={dataset}
        />
      </div>
    </div>
  );
}

export default WebApp;
