import React, {useState, useEffect} from 'react';
import InputBox from './components/InputBox';
import ResultBox from './components/ResultBox';
import GraphService from './components/GraphService';
import { computeShare } from './utils';

// Style imports
import './styles/styles.css';
import './styles/style_slider.css';
import './styles/style_button.css';
import './styles/style_text.css';
import './styles/style_tab.css';

// TODO: v1.0
//graphs and results section
//is the data correct
//Battery comparison section

//use enum with task statusses
//Save run info, elapsed time, solver time, way of solving, size of payload, etc.
//Save run to specific folder
//ENTSO-E fetch data automatically, no need for column 1,2 then 
//finding different solvers
//convert xlsx to csv?, no 2 sheets then
//import sheets with cell values instead of names?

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
//GOPACS 2 maanden missen
//What about GOPACS overwrite?? 04/01/2022
//53 Weeks? 2022
// Getallen: revenue per MW – los revenue uit opladen per MW & los revenue uit ontladen per MW, i dat niet gwn hetwelfde 2 keer 56 MW?

// The main component for the web application
function WebApp() {  
  //-------------------------------STATES---------------------------------------
   
  //all input values
  const [inputValues, setInputValues] = useState({
    // Input fields for the battery parameters
    batteryparams: [
      { label: "Efficiency (%)", placeholder: "0.922", value: "" },
      { label: "Charge_rate (MW)", placeholder: "56", value: "" },
      { label: "Discharge_rate (MW)", placeholder: "56", value: "" },
      { label: "Charge_cost (€)", placeholder: "41.79", value: "" },
      { label: "Discharge_cost (€)", placeholder: "41.79", value: "" },
      { label: "Curtailment_cost (€/MWh)", placeholder: "74.48", value: "" },
      { label: "KWcontract_costs (€/kW)", placeholder: "13.62", value: "" },
      { label: "KWmax_costs (€/kW)", placeholder: "0.96", value: "" },
      { label: "Vastrecht (€/month)", placeholder: "2760", value: "" }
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
      YearDataset: null
    },
    // State for the solver
    solver: "",
    scenarios: null //Array of scenarios to solve as well as baseline
  });

  // States to track statusses
  const [isModelImported, setIsModelImported] = useState(false); //State to track if the model is imported
  const [isServerRunning, setIsServerRunning] = useState(false); //State to track if the server is running
  const [isLoading, setIsLoading] = useState(true); //State to track if the server is loading
  const [isSolving, setIsSolving] = useState(0); //0 = not allowed, 1 = allowed, 2 = solving, 3 = solved, 4 = error, 5 = cancelling
  const [windSolarChecked, setWindSolarChecked] = useState([true, true]); //State to track if wind and solar are checked
  
  const [activeTab, setActiveTab] = useState('tab1'); // Track active results tab, default is first one
  
  const [daySelect, setDaySelect] = useState(1);  // Check which date is selected
  
  const [runStatus, setRunStatus] = useState(null);   //Solver status text

  const [taskId, setTaskId] = useState(null); //Task id of the solver in backend for this front end session

  // Raw results from solver
  const [resultsSolver, setResultsSolver] = useState({    
    ChargeI: [],
    DischargeI: [],
    ChargeC: [],
    DischargeC: [],
    CurtailmentRenewable: [],
    StateOfCharge: [],
    Profit: [],    
    Revenue: [],
    IncomePriceI: [],
    IncomePriceC: [],
    GridChargePeak: null,
    GridMaxChargePeak: [],    
  }); 
  
  //Calculated values, market & renewables
  const [calculatedMarketRenewables, setCalculatedMarketRenewables] = useState({
    imbalanceDetails: null,
    congestionDetails: null,
    renGenDetails: null,  
  });

  //Calculated values, transport costs
  const [calculatedTransportCosts, setCalculatedTransportCosts] = useState({
    KWContract: null,
    KWMax: null,
    totalKWMax: [0,0],
    Charge_peak_week: null,
    TotVastrecht: null,
    totalChargePeakWeek: 0,
    TotTransport: null,

    ChargePeakConfig: null
  });

  //Calculated values, expensive info
  const [calculatedExpensiveInfo, setCalculatedExpensiveInfo] = useState({
    TotRevenue: null,
    TotRevenueMW: null,
    TotProfits: null,
    TotCosts: null,
    TotCurtailment: null,
    TotCycles: null,
    TotLifespan: null,
    RevenueImbalance: null,
    RevenueCongestion: null,
    PowerImbalance: null,
    PowerCongestion: null,
    ChargingGrid: null,
    ChargingRenewable: null,
    CumulativeRevenuePerWeek: null
  });

  //Graph configurations
  const [marketGraphConfigs, setMarketGraphConfigs] = useState({
    priceIconfig: null,
    renGenConfig: null,
    congestionConfig: null
  });

  //Graph configurations
  const [expenseGraphConfigs, setExpenseGraphConfigs] = useState({
    socConfig: null,
    ImbalanceChargingConfig: null,
    CongestionChargingConfig: null,
    chargingGridRenConfig: null,
    cumulRevenueConfig: null
  });
  
  //-------------------------------FUNCTIONS------------------------------------

  // Function to check the server status
  const checkServerStatus = (needsToFetch) => {
    console.log("rendering webapp")    

    fetch('/cablepooling/get_state')
    .then(response => {
      if (response.status === 200) {
        return response.json();
      } else {
        throw new Error('Server is not reachable.');
      }
    })
    .then(data => {
      if (data.state === 'running') {
        console.log("Server is running.");
        setIsLoading(false);
        setIsServerRunning(true);

        checkIfAllowedToSolve(windSolarChecked, true);

        if (needsToFetch) {
          fetchResults();
        }        
      } else {
        console.error("Server is not running.");

        setIsLoading(false);
      }
    })
    .catch(error => {
      console.error("Error:", error);
      console.error("Server is not reachable.");
      setIsLoading(false);
    });    
  };

  // Function to fetch the last results from the server (not needing to run every time)
  const fetchResults = () => {
    //get last results to test with
    fetch('/cablepooling/get_last_results')
    .then(response => {
      if (!response.ok) {
        console.log("No last results found.")
      }
      return response.json();
    })
    .then(data => {
      console.log("Saved data", data) 
      if (data && data.status && data.status === 'SUCCESS') {        
        handleResults(data);
      }
    }) 
  };

  //Check these states to enable solve button
  const checkIfAllowedToSolve = (newWindSolarChecked, newIsServerRunning) => {
    const atLeastOneChecked = (newWindSolarChecked ?? windSolarChecked).some((isChecked) => isChecked);

    if (!newIsServerRunning) {
      checkServerStatus(false);
    }

    if (isModelImported && inputValues.solver && newIsServerRunning && atLeastOneChecked) {
      if (isSolving === 0) {
        setIsSolving(1);
      }
    } else {
      setIsSolving(0);
    }
  };  

  //Get value from inputValues, else placeholder (check if text entered)
  const getParamValue = (index) => {
    // Check if index is out of range
    if (index < 0 || index >= inputValues.batteryparams.length) {
      return "Index out of range";
    }
  
    const param = inputValues.batteryparams[index];
  
    // Return the value if it exists; otherwise, return the placeholder
    return param.value !== "" ? param.value : param.placeholder;
  };
  
  //Show first tab about market and renewables from imported model, solving not necesarry, only input data  
  const setMarketRenewables = () => {
    console.log("setMarketRenewables")
    // Perform calculations and set the calculatedMarketRenewables state
    const maxPrice = Math.max(Math.max(...inputValues.dataset.priceICharge), Math.max(...inputValues.dataset.priceIDischarge));
    const minPrice = Math.min(Math.min(...inputValues.dataset.priceICharge), Math.min(...inputValues.dataset.priceIDischarge));

    const validPriceC = inputValues.dataset.priceC.filter(value => value !== null && value !== undefined);
    const maxPriceC = validPriceC.length > 0 ? Math.max(...validPriceC) : 0;
    const minPriceC = validPriceC.length > 0 ? Math.min(...validPriceC) : 0;
    const occurancePriceC = 100 * validPriceC.length / inputValues.dataset.priceC.length;

    const maxRenGen = Math.max(...inputValues.dataset.renewableGeneration);
    const minRenGen = Math.min(...inputValues.dataset.renewableGeneration);
    const averageRenGen = inputValues.dataset.renewableGeneration.reduce((a, b) => a + b, 0) / inputValues.dataset.renewableGeneration.length;

    setCalculatedMarketRenewables({
      imbalanceDetails: [maxPrice, minPrice],
      congestionDetails: [maxPriceC, minPriceC, occurancePriceC],
      renGenDetails: [maxRenGen, minRenGen, averageRenGen]
    });
  };  

  //Show second tab about transport costs from imported model, also show charge peak graph
  const setTransportAndShares = () => {
    console.log("setTransportAndShares")
    // Perform calculations and set the TotTransport state and related shares

    //KWContract
    const charge_peak = resultsSolver.GridChargePeak;
    const KWContract_temp = charge_peak * parseFloat(getParamValue(6)) * 1000;
    
    //Chargepeak
    const charge_peak_week_temp = resultsSolver.GridMaxChargePeak.map(value => value * 1000);;

    //total chargepeak
    const totalChargePeakWeek_temp = charge_peak_week_temp.reduce((a, b) => a + b, 0);

    //Chargepeak * KWMax
    const KWMax_week = charge_peak_week_temp.map(value => value * parseFloat(getParamValue(7)));

    //total KWMax
    const totalKWMax_temp = KWMax_week.reduce((a, b) => a + b, 0);    

    //Totaal vastrecht
    const vastrecht_temp = parseFloat(getParamValue(8)) * 12;    

    //Total transport costs
    const TotTransport_temp = KWContract_temp + totalKWMax_temp + vastrecht_temp;

    //Set calculated values
    setCalculatedTransportCosts({
      KWContract: [KWContract_temp, computeShare(KWContract_temp, TotTransport_temp)],
      KWMax: KWMax_week,
      totalKWMax: [totalKWMax_temp, computeShare(totalKWMax_temp, TotTransport_temp)],
      Charge_peak_week: charge_peak_week_temp,
      TotVastrecht: [vastrecht_temp, computeShare(vastrecht_temp, TotTransport_temp)],
      totalChargePeakWeek: totalChargePeakWeek_temp,
      TotTransport: TotTransport_temp,

      ChargePeakConfig: GraphService.ChargePeakBarChart(charge_peak_week_temp)
    });
  };
  
  //Show third tab about expensive info from imported model
  const setComputedResults = () => {
    console.log("setComputedResults")
    // Perform calculations and set the total cycles and lifespan

    const sumIgnoreNull = (arr) => { //helper sum array
      if (!Array.isArray(arr)) {
        return 0;
      }
    
      return arr.reduce((acc, val) => {
        if (val !== null) {
          return acc + val;
        }
        return acc;
      }, 0);
    }; 
    
    const total_revenue_temp = sumIgnoreNull(resultsSolver.Revenue); //Total revenue
    const total_revenue_MW_temp = total_revenue_temp / getParamValue(1); //Total revenue per MW (charge rate)
    
    const total_profits_temp = sumIgnoreNull(resultsSolver.Profit); //Total profits
    
    const total_costs_temp = total_revenue_temp - total_profits_temp; //Total costs      

    const totCycles_temp = (sumIgnoreNull(resultsSolver.ChargeI) + 
                            sumIgnoreNull(resultsSolver.DischargeI) + 
                            sumIgnoreNull(resultsSolver.ChargeC) + 
                            sumIgnoreNull(resultsSolver.DischargeC)) / 896; //56*16  

    //Lifespan battery
    const totLifespan_temp = 7000/ totCycles_temp;

    //Power Imbalance && Congestion
    const PowerImbalance_temp = sumIgnoreNull(resultsSolver.ChargeI) + sumIgnoreNull(resultsSolver.DischargeI);
    const PowerCongestion_temp = sumIgnoreNull(resultsSolver.ChargeC) + sumIgnoreNull(resultsSolver.DischargeC);    
    const totalPower = PowerImbalance_temp + PowerCongestion_temp

    //Revenue Imbalance && Congestion
    const RevenueImbalance_temp = sumIgnoreNull(resultsSolver.IncomePriceI);
    const RevenueCongestion_temp = sumIgnoreNull(resultsSolver.IncomePriceC);

    //charging source
    const chargingRenewabletemp = inputValues.dataset.renewableGeneration
    const chargingGridtemp = resultsSolver.ChargeI.map((val, index) => {
      return -(val + (resultsSolver.ChargeC[index] || 0) - (chargingRenewabletemp[index] || 0));
    });

    let cumulativeRevenuePerMW = 0;
    const cumulativeRevenuePerWeek = [];
    for (let i = 0; i < resultsSolver.Revenue.length; i += 672) {
      const chunk = resultsSolver.Revenue.slice(i, i + 672);
      const weeklyRevenue = chunk.reduce((acc, curr) => acc + curr, 0);
      cumulativeRevenuePerMW += weeklyRevenue / getParamValue(1);
      cumulativeRevenuePerWeek.push(cumulativeRevenuePerMW);
    }

    //Set calculated values
    setCalculatedExpensiveInfo({
      TotRevenue: total_revenue_temp,
      TotRevenueMW: total_revenue_MW_temp,
      TotProfits: [total_profits_temp, computeShare(total_profits_temp, total_revenue_temp)],
      TotCosts: [total_costs_temp, computeShare(total_costs_temp, total_revenue_temp)],
      TotCurtailment: sumIgnoreNull(resultsSolver.CurtailmentRenewable),
      TotCycles: totCycles_temp,
      TotLifespan: totLifespan_temp,
      RevenueImbalance: [RevenueImbalance_temp, computeShare(RevenueImbalance_temp, total_revenue_temp)],
      RevenueCongestion: [RevenueCongestion_temp, computeShare(RevenueCongestion_temp, total_revenue_temp)],
      PowerImbalance: [PowerImbalance_temp, computeShare(PowerImbalance_temp, totalPower)],
      PowerCongestion: [PowerCongestion_temp, computeShare(PowerCongestion_temp, totalPower)],
      ChargingGrid: chargingGridtemp,
      ChargingRenewable: chargingRenewabletemp,
      CumulativeRevenuePerWeek: cumulativeRevenuePerWeek
    });
  };
  
  // Function to handle the results from the solver or fetched results
  const handleResults = (results) => {    
    const payload = results.payload;

    // Set simple state variables from the payload
    const updatedBatteryparams = inputValues.batteryparams.map(field => {
      return payload.hasOwnProperty(field.label)
        ? { ...field, value: payload[field.label] }
        : field;
    });
    
    setInputValues(prevState => ({
      batteryparams: updatedBatteryparams,
      sliderValue: payload.bess_cvalue ?? prevState.sliderValue,
      dataset: { ...inputValues.dataset, ...payload },
      solver: payload.solver ?? prevState.solver,
      scenarios: payload.scenarios ?? prevState.scenarios
    }));
    
    //FIXME: map here?
    setResultsSolver({
      ChargeI: results.model_variables.charge_i_values,
      DischargeI: results.model_variables.discharge_i_values,
      ChargeC: results.model_variables.charge_c_values,
      DischargeC: results.model_variables.discharge_c_values,
      CurtailmentRenewable: results.model_variables.curtailment_values,
      StateOfCharge: results.model_variables.soc_values,
      Profit: results.model_variables.Profit,
      Revenue: results.model_variables.Revenue,
      IncomePriceI: results.model_variables.Income_Price_I,
      IncomePriceC: results.model_variables.Income_Price_C,
      GridChargePeak: results.model_variables.grid_charge_peak_value,
      GridMaxChargePeak: results.model_variables.grid_max_charge_peak_values
    });
  }; 
  
  //--------------------------------LISTENERS-----------------------------------
  
  // Check server status upon component mounting
  useEffect(() => {
    if (isLoading) checkServerStatus(true);
  }, [isLoading, checkServerStatus]);

  //Check when solver is selected to enable the solve button whenver the solve selector is changed
  useEffect(() => {
    checkIfAllowedToSolve(windSolarChecked, isServerRunning);
  }, [inputValues.solver]);

  //Listen when dataset is filled to show market and renewables
  useEffect(() => {
    const allDatasetValuesFilled = Object.values(inputValues.dataset).every(value => value !== null);

    if (allDatasetValuesFilled) {      
      checkIfAllowedToSolve(windSolarChecked, isServerRunning);
      setMarketRenewables();
    }
  }, [inputValues.dataset])

  //Listen when results are filled to show transport costs and expensive info after solver is done
  useEffect(() => {
    // Check if all values in resultsSolver are not null
    const allValuesFilled = Object.values(resultsSolver).every(value => value !== null);  
    if (allValuesFilled) {      
      setTransportAndShares();
      setComputedResults();
    }
  }, [resultsSolver, inputValues.batteryparams]); 

  //Listen for changes and update market charts
  useEffect(() => {
    const allDatasetValuesFilled = Object.values(inputValues.dataset).every(value => value !== null);   
    if (allDatasetValuesFilled) {      
      setMarketGraphConfigs({
        priceIconfig: GraphService.PriceIchargeChart(inputValues.dataset.priceICharge, inputValues.dataset.priceIDischarge, daySelect),
        congestionConfig: GraphService.CongestionChart(inputValues.dataset.priceC, inputValues.dataset.volumeC, daySelect),
        renGenConfig: GraphService.RenGenChart(inputValues.dataset.renewableGeneration, inputValues.dataset.solarGeneration, daySelect)
      });
    }
  }, [inputValues.dataset, daySelect]); //when day or dataset changes, change 

  //Listen for changes and update expensive info charts
  useEffect(() => {
    const allValuesFilled = Object.values(calculatedExpensiveInfo).every(value => value !== null);
    const allResultsFilled = Object.values(resultsSolver).every(value => value !== null);
    if (allValuesFilled && allResultsFilled) {

      setExpenseGraphConfigs({
        cumulRevenueConfig: GraphService.CumulRevenueChart(calculatedExpensiveInfo.CumulativeRevenuePerWeek),  
        socConfig: GraphService.SoCChart(resultsSolver.StateOfCharge, daySelect),
        ImbalanceChargingConfig: GraphService.ChargingChart(resultsSolver.ChargeI, resultsSolver.DischargeI, daySelect, 7, "Imbalance"),
        CongestionChargingConfig: GraphService.ChargingChart(resultsSolver.ChargeC, resultsSolver.DischargeC, daySelect, 5, "Congestion"),
        chargingGridRenConfig: GraphService.chargingGridRenewableChart(calculatedExpensiveInfo.ChargingGrid, calculatedExpensiveInfo.ChargingRenewable, daySelect)
      });
    }
  }, [calculatedExpensiveInfo, daySelect, resultsSolver]);
        
  //-------------------------------RENDER---------------------------------------
  return (
    <div className="container">
      <header className="header">
        <div className="logo-container">
          <img src="cablepooling/img/Ventolines_Logo.png" alt="Ventolines Logo" />
        </div>          
        <div className="title-container">
          Cable Pooling Model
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
          taskId={taskId}
          setTaskId={setTaskId}
          handleResults={handleResults}
          checkIfAllowedToSolve={checkIfAllowedToSolve}
          resultsSolver={resultsSolver}       
          isServerRunning={isServerRunning}
        />

        <ResultBox
          inputValues={inputValues}
          calculatedMarketRenewables={calculatedMarketRenewables}
          marketGraphConfigs={marketGraphConfigs}
          calculatedTransportCosts={calculatedTransportCosts}
          calculatedExpensiveInfo={calculatedExpensiveInfo}
          expenseGraphConfigs={expenseGraphConfigs}
          daySelect={daySelect}
          setDaySelect={setDaySelect}
          getParamValue={getParamValue}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />        
      </div>
    </div>
  ); 
}

export default WebApp;