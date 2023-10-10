import React, { useState, useEffect, useCallback } from "react";
import InputBox from "./components/InputBox";
import ResultBox from "./components/ResultBox";
import GraphService from "./components/GraphService";
import { Bar, Line } from "react-chartjs-2";
import { computeShare, deepEqual, sumIgnoreNull } from "./utils";
import * as XLSX from "xlsx";

// Style imports
import "./styles/styles.css";
import "./styles/style_slider.css";
import "./styles/style_button.css";
import "./styles/style_text.css";
import "./styles/style_tab.css";
import "./styles/style_overlay.css";

//Format doc
//Shift + Alt + F

// TODO: v1.0
//Battery comparison section

//Multi processing - inputValues seperate with taskID and slider value

//use enum with session statusses
//Save run info, elapsed time, solver time, way of solving, size of payload, etc.
//Save run to specific folder
//ENTSO-E fetch data automatically, no need for column 1,2 then
//finding different solvers
//import sheets with cell values instead of names?
//Parallel solving possible?
//Status codes for API requests
//Calendar instead of dayselect

//TODO: v1.1
//add more solvers
//Entry fields only allow numbers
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
//normal that charging discharging doesnt change for changing transport costs?

// The main component for the web application
function WebApp() {
  //-------------------------------STATES---------------------------------------

  //all input values
  //TODO: placeholders numbers
  const [inputValues, setInputValues] = useState({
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
      priceICharge: null,
      priceIDischarge: null,
      priceC: null,
      volumeC: null,
      renewableGeneration: null,
      solarGeneration: null,
      weeklyIntervals: null,
    },
    // State for the solver
    solver: "gurobi",
    YearDataset: null,
    scenarios: null, //Array of scenarios to solve as well as baseline
  });

  // States to track statusses
  const [isModelImported, setIsModelImported] = useState(false); //State to track if the model is imported
  const [isServerRunning, setIsServerRunning] = useState(false); //State to track if the server is running
  const [isLoading, setIsLoading] = useState(true); //State to track if the server is loading
  const [isSolving, setIsSolving] = useState(0); //0 = not allowed, 1 = allowed, 2 = solving, 3 = solved, 4 = error, 5 = cancelling
  const [windSolarChecked, setWindSolarChecked] = useState([true, true]); //State to track if wind and solar are checked

  const [activeTab, setActiveTab] = useState("tab1"); // Track active results tab, default is first one

  const [daySelect, setDaySelect] = useState(1); // Check which date is selected

  const [runStatus, setRunStatus] = useState(null); //Solver status text

  const [sessionId, setSessionId] = useState(null); //Session id of the solver in backend for this front end session
  const [activeTaskID, setActiveTaskID] = useState(null);

  const [activeResultsTab, setActiveResultsTab] = useState("tab1");

  const [isGraphExpanded, setIsGraphExpanded] = useState(false);
  const [expandedGraphConfig, setExpandedGraphConfig] = useState(null);

  const [fetchData, setFetchData] = useState(null);

  // Raw results from solver
  const [resultsSolver, setResultsSolver] = useState({});

  //Calculated values, market & renewables
  const [calculatedMarketRenewables, setCalculatedMarketRenewables] = useState({
    imbalanceDetails: null,
    congestionDetails: null,
    renGenDetails: null,
  });

  //Market Graph configurations
  const [marketGraphConfigs, setMarketGraphConfigs] = useState({
    priceIconfig: null,
    renGenConfig: null,
    congestionConfig: null,
  });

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
    (newWindSolarChecked, newIsServerRunning, newBatteryparams) => {
      const atLeastOneChecked = (newWindSolarChecked ?? windSolarChecked).some((isChecked) => isChecked);

      const allParamsValid = newBatteryparams.every((param) => {
        return (!isNaN(parseFloat(param.value)) && isFinite(param.value)) || (!isNaN(parseFloat(param.placeholder)) && isFinite(param.placeholder));
      });

      /*if (!newIsServerRunning) {
      checkServerStatus(false);
    }*/

      if (isModelImported && inputValues.solver && newIsServerRunning && atLeastOneChecked && allParamsValid) {
        if (isSolving === 0) {
          setIsSolving(1);
        }
      } else {
        setIsSolving(0);
      }
    },
    [inputValues.solver, isModelImported, isSolving, windSolarChecked]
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
          if (data.state === "running") {
            console.log("Server is running.");
            setIsLoading(false);
            setIsServerRunning(true);

            checkIfAllowedToSolve(windSolarChecked, true, inputValues.batteryparams);

            if (needsToFetch) {
              fetchResults();
            }
          } else {
            console.error("Server is not running.");

            setIsLoading(false);
          }
        })
        .catch((error) => {
          console.error("Error:", error);
          console.error("Server is not reachable.");
          setIsLoading(false);
        });
    },
    [checkIfAllowedToSolve, inputValues.batteryparams, windSolarChecked]
  );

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

  //Get value from inputValues, else placeholder (check if text entered)
  const getParamValue = useCallback(
    (index) => {
      if (index < 0 || index >= inputValues.batteryparams.length) {
        console.warn(`Index out of range: ${index}`);
        return null; // Returning NaN to signify "Not a Number"
      }

      const param = inputValues.batteryparams[index];
      const valueToUse = param.value !== "" ? param.value : param.placeholder;

      // Try to convert to a float, if not possible, return NaN
      if (!isNaN(parseFloat(valueToUse))) {
        return parseFloat(valueToUse);
      } else {
        return NaN; // Returning NaN to signify "Not a Number"
      }
    },
    [inputValues.batteryparams]
  );

  //Show first tab about market and renewables from imported model, solving not necesarry, only input data
  const setMarketRenewables = useCallback(() => {
    console.log("setMarketRenewables");

    // Perform calculations and set the calculatedMarketRenewables state
    const maxPrice = Math.max(Math.max(...inputValues.dataset.priceICharge), Math.max(...inputValues.dataset.priceIDischarge));
    const minPrice = Math.min(Math.min(...inputValues.dataset.priceICharge), Math.min(...inputValues.dataset.priceIDischarge));

    const validPriceC = inputValues.dataset.priceC.filter((value) => value !== null && value !== undefined);
    const maxPriceC = validPriceC.length > 0 ? Math.max(...validPriceC) : 0;
    const minPriceC = validPriceC.length > 0 ? Math.min(...validPriceC) : 0;
    const occurancePriceC = (100 * validPriceC.length) / inputValues.dataset.priceC.length;

    const maxRenGen = Math.max(...inputValues.dataset.renewableGeneration);
    const minRenGen = Math.min(...inputValues.dataset.renewableGeneration);
    const averageRenGen = inputValues.dataset.renewableGeneration.reduce((a, b) => a + b, 0) / inputValues.dataset.renewableGeneration.length;

    setCalculatedMarketRenewables({
      imbalanceDetails: [maxPrice, minPrice],
      congestionDetails: [maxPriceC, minPriceC, occurancePriceC],
      renGenDetails: [maxRenGen, minRenGen, averageRenGen],
    });
  }, [inputValues.dataset.priceC, inputValues.dataset.priceICharge, inputValues.dataset.priceIDischarge, inputValues.dataset.renewableGeneration]);

  //Show second tab about transport costs from imported model, also show charge peak graph
  const setTransportAndShares = useCallback(() => {
    console.log("setTransportAndShares");

    // Initialize an object to hold the calculated transport costs for each taskId.
    let calculatedTransportCostsByTaskId = {};

    const KWContractList = [parseFloat(inputValues.batteryparams[5].value)];
    const KWMaxList = [parseFloat(inputValues.batteryparams[6].value)];
    const VastrechtList = [parseFloat(inputValues.batteryparams[7].value)];

    //loop over scenarios and add to lists
    if (inputValues.scenarios !== null && inputValues.scenarios !== undefined) {
      for (let i = 0; i < inputValues.scenarios.length; i++) {
        if (inputValues.scenarios[i].id === 99) {
          KWContractList.push(parseFloat(inputValues.scenarios[i].kwcontract));
          KWMaxList.push(parseFloat(inputValues.scenarios[i].kwmax));
          VastrechtList.push(parseFloat(inputValues.scenarios[i].fixedcharge));
        } else {
          KWContractList.push(parseFloat(inputValues.batteryparams[5].value));
          KWMaxList.push(parseFloat(inputValues.batteryparams[6].value));
          VastrechtList.push(parseFloat(inputValues.batteryparams[7].value));
        }
      }
    }

    // Loop through each taskId in resultsSolver.
    let index = 0;
    for (let taskId in resultsSolver) {
      // Retrieve the results for this taskId.
      const taskResults = resultsSolver[taskId];

      const charge_peak = taskResults.GridChargePeak;
      const KWContract = charge_peak * KWContractList[index] * 1000;

      const charge_peak_week_temp = taskResults.GridMaxChargePeak.map((value) => value * 1000);
      const totalChargePeakWeek_temp = charge_peak_week_temp.reduce((a, b) => a + b, 0);
      const KWMax_week = charge_peak_week_temp.map((value) => value * KWMaxList[index]);

      const totalKWMax_temp = KWMax_week.reduce((a, b) => a + b, 0);

      const vastrecht_temp = VastrechtList[index];

      const TotTransport_temp = KWContract + totalKWMax_temp + vastrecht_temp;

      //hypotethical
      const max_KWMax_potential_temp = Math.max(...KWMax_week) * 52;
      const max_KWContract_potential_temp = KWContract;
      const max_transportcosts_potential = max_KWMax_potential_temp + max_KWContract_potential_temp + vastrecht_temp;
      const peak_size_potential = Math.max(...charge_peak_week_temp) / 1000;

      //max possible transport costs
      const max_KWMax_possible = getParamValue(1) * KWMaxList[index] * 1000 * 52;
      const max_KWContract_possible = getParamValue(1) * KWContractList[index] * 1000;
      const max_transportcosts_possible = max_KWMax_possible + max_KWContract_possible + vastrecht_temp;

      calculatedTransportCostsByTaskId[taskId] = {
        KWContract: [KWContract, computeShare(KWContract, TotTransport_temp)],
        KWMax: KWMax_week,
        totalKWMax: [totalKWMax_temp, computeShare(totalKWMax_temp, TotTransport_temp)],
        Charge_peak_week: charge_peak_week_temp,
        TotVastrecht: [vastrecht_temp, computeShare(vastrecht_temp, TotTransport_temp)],
        totalChargePeakWeek: totalChargePeakWeek_temp,
        TotTransport: [TotTransport_temp, computeShare(TotTransport_temp, max_transportcosts_possible)],
        PotKWMax: max_KWMax_potential_temp,
        label: taskResults.label,
        MaxPeak: Math.max(...charge_peak_week_temp),
        MaxKWMax: Math.max(...KWMax_week),

        PossibleKWMax: [max_KWMax_possible, computeShare(max_KWMax_possible, max_transportcosts_possible)],
        PossibleKWContract: [max_KWContract_possible, computeShare(max_KWContract_possible, max_transportcosts_possible)],
        PossibleTotTransport: max_transportcosts_possible,

        PotentialKWMax: [max_KWMax_potential_temp, computeShare(max_KWMax_potential_temp, max_transportcosts_potential)],
        PotentialKWContract: [max_KWContract_potential_temp, computeShare(max_KWContract_potential_temp, max_transportcosts_potential)],
        PotentialTotTransport: max_transportcosts_potential,
        PotentialPeakSize: peak_size_potential,
      };
      index++;
    }

    //set active Results tab to the latest value
    const activeResultsTabtemp = "tab" + index;
    setActiveResultsTab(activeResultsTabtemp);

    console.log(calculatedTransportCostsByTaskId);

    // Now you can set the calculated values.
    setCalculatedTransportCosts(calculatedTransportCostsByTaskId);

    return calculatedTransportCostsByTaskId;
  }, [getParamValue, inputValues.batteryparams, inputValues.scenarios, resultsSolver]);

  //Show third tab about expensive info from imported model
  const setComputedResults = useCallback(
    (allTransportInfo) => {
      console.log("setComputedResults");

      let computedResultsByTaskId = {};

      let finalPowerOutput = getParamValue(1);
      let finalSliderValue = parseFloat(inputValues.sliderValue);

      let count = 0;
      for (let taskId in resultsSolver) {
        const taskResults = resultsSolver[taskId];

        if (count !== 0) {
          finalPowerOutput = inputValues.scenarios[count - 1].power_output;
          finalSliderValue = inputValues.scenarios[count - 1].slider_value;
        }

        // Your existing logic to compute various metrics, adjusted to use taskResults instead of resultsSolver
        const total_revenue_temp = sumIgnoreNull(taskResults.Revenue);
        const total_revenue_MW_temp = total_revenue_temp / finalPowerOutput;
        const total_profits_temp = sumIgnoreNull(taskResults.Profit_notc) - allTransportInfo[taskId].TotTransport[0];
        const total_costs_temp = total_revenue_temp - total_profits_temp;

        const totCycles_temp =
          (sumIgnoreNull(taskResults.ChargeI) +
            sumIgnoreNull(taskResults.DischargeI) +
            sumIgnoreNull(taskResults.ChargeC) +
            sumIgnoreNull(taskResults.DischargeC)) /
          ((finalPowerOutput * 2 * 4) / finalSliderValue);

        //Lifespan battery
        const totLifespan_temp = getParamValue(8) / totCycles_temp;

        //Power Imbalance && Congestion
        const PowerImbalance_temp = sumIgnoreNull(taskResults.ChargeI) + sumIgnoreNull(taskResults.DischargeI);
        const PowerCongestion_temp = sumIgnoreNull(taskResults.ChargeC) + sumIgnoreNull(taskResults.DischargeC);
        const totalPower = PowerImbalance_temp + PowerCongestion_temp;

        //Revenue Imbalance && Congestion
        const RevenueImbalance_temp = sumIgnoreNull(taskResults.IncomePriceI);
        const RevenueCongestion_temp = sumIgnoreNull(taskResults.IncomePriceC);

        //charging source
        const renewableGeneration = inputValues.dataset.renewableGeneration;
        const chargingGridtemp = taskResults.ChargeI.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.ChargeC[index] || 0;
          const dischargeI = taskResults.DischargeI[index] || 0;
          const dischargeC = taskResults.DischargeC[index] || 0;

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
        const ChargingRenewable = taskResults.ChargeI.map((val, index) => {
          const chargeI = val || 0;
          const chargeC = taskResults.ChargeC[index] || 0;
          const dischargeI = taskResults.DischargeI[index] || 0;
          const dischargeC = taskResults.DischargeC[index] || 0;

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
          TotWeeklyRevenue.push(weeklyRevenue / finalPowerOutput);
          cumulativeRevenuePerMW += weeklyRevenue / finalPowerOutput;
          cumulativeRevenuePerWeek.push(cumulativeRevenuePerMW);
        }

        const chargingCosttemp = ((sumIgnoreNull(taskResults.ChargeI) + sumIgnoreNull(taskResults.ChargeC)) * getParamValue(2)) / 4;
        const chargingICosttemp = (sumIgnoreNull(taskResults.ChargeI) * getParamValue(2)) / 4;
        const chargingCCosttemp = (sumIgnoreNull(taskResults.ChargeC) * getParamValue(2)) / 4;
        const disChargingCosttemp = ((sumIgnoreNull(taskResults.DischargeI) + sumIgnoreNull(taskResults.DischargeC)) * getParamValue(3)) / 4;
        const disChargingICosttemp = (sumIgnoreNull(taskResults.DischargeI) * getParamValue(3)) / 4;
        const disChargingCCosttemp = (sumIgnoreNull(taskResults.DischargeC) * getParamValue(3)) / 4;

        const curtailmentCosttemp = (sumIgnoreNull(taskResults.CurtailmentRenewable) * getParamValue(4)) / 4;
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
        count++;
      }

      // Once you have computed all results for each taskId, set the state.
      setCalculatedExpensiveInfo(computedResultsByTaskId);
    },
    [getParamValue, inputValues.dataset.renewableGeneration, inputValues.scenarios, resultsSolver, inputValues.sliderValue]
  );

  const setBatteryComparison = useCallback(() => {
    console.log("setBatteryComparison");

    const powerList_temp = [getParamValue(1)];
    //Get a list of all power outputs in the scenarios
    if (inputValues.scenarios !== null && inputValues.scenarios !== undefined) {
      for (let i = 0; i < inputValues.scenarios.length; i++) {
        powerList_temp.push(parseFloat(inputValues.scenarios[i].power_output));
      }
    }

    const revenueList_temp = [];
    for (let taskId in calculatedExpensiveInfo) {
      const taskExpensiveInfo = calculatedExpensiveInfo[taskId];
      revenueList_temp.push(taskExpensiveInfo.TotRevenueMW);
    }

    // Combine the two lists into an array of objects, each having a power and a revenue property
    const combinedList = powerList_temp.map((power, index) => ({
      power,
      revenue: revenueList_temp[index],
    }));

    // Sort the combined list by the power property
    combinedList.sort((a, b) => a.power - b.power);

    // Extract the sorted lists
    const sortedPowerList = combinedList.map((item) => item.power);
    const sortedRevenueList = combinedList.map((item) => item.revenue);

    setBatteryComparisonGraphConfig({
      revenuePowerRelation: GraphService.RevenuePowerRelation(sortedRevenueList, sortedPowerList),
    });
  }, [calculatedExpensiveInfo, getParamValue, inputValues.scenarios]);

  // Function to handle the results from the solver or fetched results
  const handleResults = (results, taskID) => {
    console.log("handleResults");

    // Ensure results, payload, and model_variables exist
    if (results && results.payload && results.model_variables) {
      const payload = results.payload;

      setActiveTaskID(taskID);

      //FIXME: payload and inputValues are inherently different, so deepEqual will always return false
      if (!deepEqual(payload, inputValues)) {
        const labelMapping = {
          efficiency: 0,
          power_output: 1,
          charge_cost: 2,
          discharge_cost: 3,
          curtailment_cost: 4,
          kwcontract_costs: 5,
          kwmax_costs: 6,
          fixedcharge: 7,
          tot_cycles: 8,
          net_connection: 9,
        };

        // Update inputValues if they differ from payload
        const updatedBatteryparams = inputValues.batteryparams.map((field, index) => {
          const payloadKey = Object.keys(labelMapping).find((key) => labelMapping[key] === index);

          return payloadKey && payload.hasOwnProperty(payloadKey) ? { ...field, value: payload[payloadKey] } : field;
        });

        setInputValues((prevState) => ({
          batteryparams: updatedBatteryparams,
          sliderValue: payload.bess_cvalue ?? prevState.sliderValue,
          dataset: {
            ...inputValues.dataset,
            timesteps: payload.timesteps,
            priceICharge: payload.priceICharge,
            priceIDischarge: payload.priceIDischarge,
            priceC: payload.priceC,
            volumeC: payload.volumeC,
            renewableGeneration: payload.renewableGeneration,
            solarGeneration: payload.solarGeneration,
            weeklyIntervals: payload.weeklyIntervals,
          },
          solver: payload.solver ?? prevState.solver,
          scenarios: payload.scenarios ?? prevState.scenarios,
          YearDataset: payload.YearDataset ?? prevState.YearDataset,
        }));
      } else {
        console.log("Payload and inputValues are equal");
      }

      // Always update ResultsSolver with new results from the solver
      setResultsSolver((prevResults) => ({
        ...prevResults,
        [taskID]: {
          ChargeI: results.model_variables.charge_i,
          DischargeI: results.model_variables.discharge_i,
          ChargeC: results.model_variables.charge_c,
          DischargeC: results.model_variables.discharge_c,
          CurtailmentRenewable: results.model_variables.curtail_renewable,
          StateOfCharge: results.model_variables.soc,
          Profit_notc: results.model_variables.Profit_notc,
          Revenue: results.model_variables.Revenue,
          IncomePriceI: results.model_variables.Income_Price_I,
          IncomePriceC: results.model_variables.Income_Price_C,
          GridChargePeak: results.model_variables.grid_charge_peak,
          GridMaxChargePeak: results.model_variables.grid_max_charge_peak,
          label: results.label,
        },
      }));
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
    checkIfAllowedToSolve(windSolarChecked, isServerRunning, inputValues.batteryparams);
  }, [inputValues.solver, checkIfAllowedToSolve, isServerRunning, windSolarChecked, inputValues.batteryparams]);

  //Listen when dataset is filled to show market and renewables
  useEffect(() => {
    const allDatasetValuesFilled = Object.values(inputValues.dataset).every((value) => value !== null);

    if (allDatasetValuesFilled) {
      checkIfAllowedToSolve(windSolarChecked, isServerRunning, inputValues.batteryparams);
      setMarketRenewables();
    }
  }, [inputValues.dataset, checkIfAllowedToSolve, isServerRunning, windSolarChecked, inputValues.batteryparams, setMarketRenewables]);

  //Listen when results are filled to show transport costs and expensive info after solver is done
  useEffect(() => {
    const hasResults = Object.keys(resultsSolver).length > 0;
    //TODO: check if batteryparams have values or placeholders

    // Check if all values in resultsSolver have at least one item
    if (hasResults) {
      const TCinfo = setTransportAndShares();
      setComputedResults(TCinfo);
    }
  }, [resultsSolver, inputValues.batteryparams, setComputedResults, setTransportAndShares]);

  //Listen for changes and update market charts
  useEffect(() => {
    const allDatasetValuesFilled = Object.values(inputValues.dataset).every((value) => value !== null);

    if (allDatasetValuesFilled) {
      setMarketGraphConfigs({
        priceIconfig: GraphService.PriceIchargeChart(inputValues.dataset.priceICharge, inputValues.dataset.priceIDischarge, daySelect),
        congestionConfig: GraphService.CongestionChart(inputValues.dataset.priceC, inputValues.dataset.volumeC, daySelect),
        renGenConfig: GraphService.RenGenChart(inputValues.dataset.renewableGeneration, inputValues.dataset.solarGeneration, daySelect),
      });
    }
  }, [inputValues.dataset, daySelect]); //when day or dataset changes, change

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
          socConfig: GraphService.SoCChart(taskResultsSolver.StateOfCharge, daySelect),
          ImbalanceChargingConfig: GraphService.ChargingChart(taskResultsSolver.ChargeI, taskResultsSolver.DischargeI, daySelect, "Imbalance"),
          CongestionChargingConfig: GraphService.ChargingChart(taskResultsSolver.ChargeC, taskResultsSolver.DischargeC, daySelect, "Congestion"),
          chargingGridRenConfig: GraphService.chargingGridRenewableChart(
            taskExpensiveInfo.ChargingGrid,
            taskExpensiveInfo.ChargingRenewable,
            inputValues.dataset.renewableGeneration,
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
  }, [calculatedExpensiveInfo, daySelect, resultsSolver, inputValues.dataset.renewableGeneration]);

  useEffect(() => {
    if (inputValues.scenarios && inputValues.scenarios.length > 0 && inputValues.scenarios[0].id === 88) {
      setBatteryComparison();
    }
  }, [calculatedExpensiveInfo, inputValues.scenarios, setBatteryComparison]);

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
          inputValues={inputValues}
          setInputValues={setInputValues}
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
          setResultsSolver={setResultsSolver}
          setCalculatedTransportCosts={setCalculatedTransportCosts}
          setCalculatedExpensiveInfo={setCalculatedExpensiveInfo}
          setExpenseGraphConfigs={setExpenseGraphConfigs}
          handleSaveClick={handleSaveClick}
          fetchData={fetchData}
          setFetchData={setFetchData}
        />

        <ResultBox
          inputValues={inputValues}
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
          getParamValue={getParamValue}
          batteryComparisonGraphConfig={batteryComparisonGraphConfig}
          resultSolver={resultsSolver}
        />
      </div>
    </div>
  );
}

export default WebApp;
