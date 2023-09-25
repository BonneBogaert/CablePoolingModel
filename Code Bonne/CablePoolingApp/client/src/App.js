// Necessary imports from React library and external libraries
import React, {useState, useEffect} from 'react';

import { Bar, Line } from 'react-chartjs-2';

import DropdownMenu from './components/DropdownMenu'; // Dropdown component import
import GraphService from './components/GraphService';
import ImportButton from './components/ImportButton';
import requestModel from './model/requestModel';
import { formatNumbers } from './utils';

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
//GOPACS automatic download CSV,If there is internet connection, automatically fetch GOPACS Data, no need for column 3,4 anymore then
//ENTSO-E fetch data automatically, no need for column 1,2 then 
//finding different solvers
//convert xlsx to csv
//import sheets with cell values instead of names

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
    solver: ""
  });

  // States to track statusses
  const [isModelImported, setIsModelImported] = useState(false);
  const [isServerRunning, setIsServerRunning] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [isSolving, setIsSolving] = useState(0); //0 = not allowed, 1 = allowed, 2 = solving, 3 = solved, 4 = error, 5 = cancelling

  // Track active results tab
  const [activeTab, setActiveTab] = useState('tab1');

  // Check which date is selected
  const [daySelect, setDaySelect] = useState(1);  

  //Solver status text //TODO: ""
  const [runStatus, setRunStatus] = useState(null);  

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

  const [taskId, setTaskId] = useState(null);
  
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
    ChargePeakConfig: null,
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
  
  // Handle the change of user inputs
  const handleInputChange = (index, event) => {
    const newInputValues = [...inputValues.batteryparams];
    newInputValues[index].value = event.target.value;

    setInputValues({
      ...inputValues,
      batteryparams: newInputValues
    });
  };

  const handleGOPACSclick = () => {
    console.log("GOPACS scraping")
    //TODO: make automatic with selector for year
    const year = 2022;

    fetch(`/cablepooling/scrape/${year}`)
    .then(response => {
      if (response.status === 200) {
        return response.json();
      } else {
        throw new Error('Server is not reachable.');
      }
    })
    .then(data => {
      if (data.state === 'SUCCESS') {
        console.log("GOPACS success");
        console.log("GOPACS data", data.gopacs);

        setInputValues(prevState => ({
          ...prevState,
          dataset: {
            ...prevState.dataset,
            priceC: data.gopacs.Price,
            volumeC: data.gopacs.Volume
          }
        }));
      } else {
        console.error("GOPACS failed");
      }
    })
    .catch(error => {
      console.error("Gopacs Error:", error);
    });  
  };

  const handleDaySelectChange = (event) => {
    let value = parseInt(event.target.value);
    value = Math.min(365, Math.max(1, value || 1));  // Ensure value is between 1 and 365

    setDaySelect(value);
  };

  const handleDayButtonClick = (increment) => {
    setDaySelect(Math.min(365, Math.max(1, daySelect + increment)));
  };

  // Function to check the server status
  const checkServerStatus = () => {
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

        fetchResults();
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
      if (data && data.state && data.state === 'SUCCESS') {
        checkIfAllowedToSolve();
        handleResults(data);
      }
    }) 
  };

  //Check these three states to enable solve button
  const checkIfAllowedToSolve = () => {
    if (isModelImported && inputValues.solver && isServerRunning) {
      if (isSolving == 0) {
        setIsSolving(1);
      }
    } else {
      setIsSolving(0);
    }
  };

  // Check server status upon component mounting
  useEffect(() => {
    if (isLoading) checkServerStatus();
  }, [isLoading, checkServerStatus]);

  //Check when solver is selected to enable the solve button
  useEffect(() => {
    checkIfAllowedToSolve();
  }, [inputValues.solver]);

  const handleSolveClick = () => {
    if (isSolving == 0) { //If solve is clicked when it is not allowed, normally impossible
      console.error("Error: not allowed to solve, not all data is ready.");
    } else if (isSolving == 1 || isSolving == 4 || isSolving == 3) { //If allowed to solve or trying again after error, or after solve      
      const allDatasetValuesFilled = Object.values(inputValues.dataset).every(value => value !== null);

      if (allDatasetValuesFilled) {
          const startTime = Date.now();   
          setIsSolving(2);   
          setRunStatus("Starting computation...");

          const formatPayloadForModel = () => {
            const batteryParameters = inputValues.batteryparams.reduce((acc, field, index) => {
              const value = field.value ? field.value : parseFloat(field.placeholder);
              acc[index] = value;
              return acc;
            }, []);
          
            return {
              ...inputValues.dataset,
              finalEntries: batteryParameters,
              bess_cvalue: parseFloat(inputValues.sliderValue),
              solver: inputValues.solver,
            };
          };

          const payload = new requestModel(formatPayloadForModel());        

          //TODO: check for wrong data types, if so, return error, null

          console.log("payload", payload)

          fetch('/cablepooling/compute_model', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          })
          .then(response => {
            console.log("response", response);

            return response.json(); // Return the Promise here
          })
          .then(data => {
            const taskId = data.task_id;
            setTaskId(taskId);
            console.log("Task ID:", taskId.toString());

            let iterationCount = 0;
          
            const pollStatus = () => {
              fetch(`/cablepooling/compute_status/${taskId}`)
              .then(response => {
                if (response.status === 404) {
                  console.log("Task not found. Stopping polling.");
                  clearInterval(interval); // Stop polling
                  return Promise.reject("Task not found");
                }
                return response.json();
              })
              .then(statusData => {
                if (statusData.status === 'SUCCESS') {
                  console.log(`Task Status: completed`);
                  // Handle the result from the server here
                  console.log("Computation results: ", statusData);
          
                  setIsSolving(3);
                  const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places
                  console.log(`Solving took ${timeTakenInMinutes} minutes.`);

                  setRunStatus(`Model solved in ${timeTakenInMinutes} min.`);
                  
                  clearInterval(interval);

                  handleResults(statusData);
                } else if (statusData.status === 'FAILURE') { //not used
                  console.error("Error: Computation failed.");
                  setIsSolving(4);

                  clearInterval(interval);
                } else if (statusData.status === 'STOPPED') { //not used
                  console.log("Computation stopped");
                  setRunStatus("Computation stopped.")
                  setIsSolving(1);

                  clearInterval(interval);
                } else {
                  console.log(`Task Status: pending, ${statusData.run_status}`);
                  //Get specific status
                  if (statusData.run_status) {
                    setRunStatus(statusData.run_status)
                  }
                }
              })
              .catch(error => {
                console.error("Error:", error);
                setIsSolving(4);
                clearInterval(interval); // Stop polling
              });
              // Increment the counter after each iteration
              iterationCount++;

              // After 5 iterations, change the polling interval to 10 seconds
              if (iterationCount === 5) {
                clearInterval(interval);
                interval = setInterval(pollStatus, 10000);
              }
            };

            pollStatus();
          
            //Start polling for status
            //TODO: change interval to 3 seconds in production
            let interval = setInterval(pollStatus, 3000);
          })
          .catch(error => {
            console.error("Error:", error);
            setIsSolving(4);
          });
      } else {
        console.error("Error: not all data has been imported.");
        setIsSolving(0);   
      }    
    } else if (isSolving == 2) { // If cancelling the solve
      setIsSolving(5);
      //cancelling back end, waiting for cancel
      fetch(`/cablepooling/compute_model/stop/${taskId}`, {
        method: 'POST',
      });
    } else {
      console.error("Error: undefined solving state");
    }
  };

  const computeShare = (value, total) => {
    return 100 * value / total;
  };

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

  const getParamValue = (index) => {
    // Check if index is out of range
    if (index < 0 || index >= inputValues.batteryparams.length) {
      return "Index out of range";
    }
  
    const param = inputValues.batteryparams[index];
  
    // Return the value if it exists; otherwise, return the placeholder
    return param.value !== "" ? param.value : param.placeholder;
  };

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

      ChargePeakConfig: GraphService.ChargePeakBarChart(charge_peak_week_temp), //FIXME: not visible
    });
  };
  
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
      solver: payload.solver ?? prevState.solver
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

  const getButtonClassName = (isSolving) => {
    switch (isSolving) {
      case 2: 
      case 5:
        return "cancel-button";
      case 4: return "error-button";
      default: return "";
    }
  };
  
  const getButtonText = (isSolving) => {
    switch (isSolving) {
      case 0: return "Input incomplete";
      case 1: return "Solve";      
      case 2: return "Cancel";
      case 3: return "Solved!";
      case 4: return "Error! Try Again";
      case 5: return "Cancelling...";
      default: return "Solve";
    }
  };

  useEffect(() => {
    const allDatasetValuesFilled = Object.values(inputValues.dataset).every(value => value !== null);

    if (allDatasetValuesFilled) {      
      checkIfAllowedToSolve();
      setMarketRenewables();
    }
  }, [inputValues.dataset])

  useEffect(() => {
    // Check if all values in resultsSolver are not null
    const allValuesFilled = Object.values(resultsSolver).every(value => value !== null);  
    if (allValuesFilled) {      
      setTransportAndShares();
      setComputedResults();
    }
  }, [resultsSolver, inputValues.batteryparams]); 

  //Listen for changes and update charts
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
  
  //layout of screen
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
        <div className="content-box small">
          <div className="box-content">
            <div className="box-title">Battery parameters</div>

            {inputValues.batteryparams.map((field, index) => (
                <div key={index} className="field-container">
                    <label className="label_input" htmlFor={`input${index}`}>{field.label}</label>
                    <input 
                        className="entry_input_field" 
                        type="number" 
                        id={`input${index}`}
                        placeholder={field.placeholder}
                        value={field.value}
                        onChange={event => handleInputChange(index, event)}
                        onInput={event => {
                            const value = event.target.value;
                            if (value && !/^[\d]*\.?[\d]*$/.test(value)) {
                                event.target.setCustomValidity('Only decimal numbers are allowed.');
                            } else {
                                event.target.setCustomValidity('');
                            }
                        }}
                        pattern="^[0-9]*[.,]?[0-9]*$"
                        title="Only decimal numbers are allowed"
                    />
                </div>
            ))}

            <div className="slider-container">
              <label className="slider-label" htmlFor="bess-slider">Bess ratio {inputValues.sliderValue} C</label>
              <input type="range" id="bess-slider" name="bess-slider" min="0.25" max="2" step="0.25" value={inputValues.sliderValue} onChange={(e) => 
                setInputValues({
                  ...inputValues, 
                  sliderValue: e.target.value
                })}  
              />
            </div>

            <hr />

            <div className="box-title">Wind & Solar data</div>           

            <ImportButton 
              setInputValues={setInputValues}
              setIsModelImported={setIsModelImported}
            />

            <hr />

            <div className="box-title">Congestion</div>

            <div className="button-container">
              <label className="button-label">GOPACS</label>
              <button className="button" onClick={handleGOPACSclick}>Scrape data</button>
            </div>

            <hr />
            
            <div className="button-container">
              <label className="slider-label">Solver</label>
              <DropdownMenu setInputValues={setInputValues}/>
            </div>

            <div className="solve-button-container">
              <button 
                className={`button ${getButtonClassName(isSolving)}`} 
                style={{ width: "100%" }} 
                onClick={handleSolveClick} 
                disabled={isSolving === 0}
              >
                {getButtonText(isSolving)}
              </button>
            </div>
            
            {runStatus != null && (<label className="info-label">Status: <strong>{runStatus}</strong></label>)}
          </div>  
        </div>
        
        <div className="content-box large">
          <div className="box-title">Results</div>

          <div className="tabs-container">
            <button className={`tab ${activeTab === 'tab1' ? 'active' : ''}`} id="tab1" onClick={() => setActiveTab('tab1')}>Markets & Renewables</button>
            <button className={`tab ${activeTab === 'tab2' ? 'active' : ''}`} id="tab2" onClick={() => setActiveTab('tab2')}>Transport costs</button>
            <button className={`tab ${activeTab === 'tab3' ? 'active' : ''}`} id="tab3" onClick={() => setActiveTab('tab3')}>Expensive info</button>
            <button className={`tab ${activeTab === 'tab4' ? 'active' : ''}`} id="tab4" onClick={() => setActiveTab('tab4')}>Battery size comparison</button>
          </div>

          {activeTab === 'tab1' && (
            <div className="result-container">
              <div className="table-content">   
                <div className="table-content-box"> 
                  <label className="subtitle-label">Markets & Renewables</label>      

                  <label className="table-label">Year dataset: <strong>{inputValues.dataset.YearDataset !== null ? inputValues.dataset.YearDataset : null}</strong></label>   

                  {inputValues.dataset.priceICharge && (
                    <div className="field-container"> 
                        <label className="label_input">Day select</label>
                        <button className="day-button" onClick={() => handleDayButtonClick(-1)}>-</button>
                        <input 
                            className="entry_input_field_day" 
                            type="number"
                            min="1"
                            max="365"
                            onChange={handleDaySelectChange}
                            value={daySelect}
                        />
                        <button className="day-button" onClick={() => handleDayButtonClick(1)}>+</button>
                    </div>
                  )}    

                  <hr />

                  <label className="table-label"><strong>Imbalance market</strong></label>   

                  <label className="table-label">Maximum (€): <strong>{calculatedMarketRenewables.imbalanceDetails !== null && formatNumbers(calculatedMarketRenewables.imbalanceDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (€): <strong>{calculatedMarketRenewables.imbalanceDetails !== null && formatNumbers(calculatedMarketRenewables.imbalanceDetails[1])}</strong></label>   

                  <hr />

                  <label className="table-label"><strong>Congestion market</strong></label>   

                  <label className="table-label">Maximum (€): <strong>{calculatedMarketRenewables.congestionDetails !== null && formatNumbers(calculatedMarketRenewables.congestionDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (€): <strong>{calculatedMarketRenewables.congestionDetails !== null && formatNumbers(calculatedMarketRenewables.congestionDetails[1])}</strong></label>   
                  <label className="table-label">Occurance (%): <strong>{calculatedMarketRenewables.congestionDetails !== null && formatNumbers(calculatedMarketRenewables.congestionDetails[2])}</strong></label>

                  <hr />

                  <label className="table-label"><strong>Renewable generation</strong></label>   

                  <label className="table-label">Maximum (MW): <strong>{calculatedMarketRenewables.renGenDetails !== null && formatNumbers(calculatedMarketRenewables.renGenDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (MW): <strong>{calculatedMarketRenewables.renGenDetails !== null && formatNumbers(calculatedMarketRenewables.renGenDetails[1])}</strong></label>   
                  <label className="table-label">Average (MW): <strong>{calculatedMarketRenewables.renGenDetails !== null && formatNumbers(calculatedMarketRenewables.renGenDetails[2])}</strong></label>    
                </div>
              </div>
              <div className="graph-content">
                <div className="graph-content-box"> 
                  {marketGraphConfigs.priceIconfig && (
                    <div className="graph-item large">
                        <Bar data={marketGraphConfigs.priceIconfig.data} options={marketGraphConfigs.priceIconfig.options} />
                    </div>                      
                  )}

                  {marketGraphConfigs.congestionConfig && (
                    <div className="graph-item large">
                        <Bar data={marketGraphConfigs.congestionConfig.data} options={marketGraphConfigs.congestionConfig.options} />
                    </div>                      
                  )}

                  {marketGraphConfigs.renGenConfig && (
                    <div className="graph-item large">
                        <Line data={marketGraphConfigs.renGenConfig.data} options={marketGraphConfigs.renGenConfig.options} />
                    </div>                      
                  )}
                </div>
              </div>
            </div>
          )}
          {activeTab === 'tab2' && (
            <div className="result-container">
              <div className="table-content">              
                  <div className="table-content-box">          
                    <label className="subtitle-label">Transport costs</label>        
                    <label className="table-label">
                      KWContract (€): <strong>
                          {calculatedTransportCosts.KWContract !== null ? formatNumbers(calculatedTransportCosts.KWContract) : null}
                          {calculatedTransportCosts.KWContract !== null && calculatedTransportCosts.KWContract[1] !== null ? ` (${formatNumbers(calculatedTransportCosts.KWContract[1], 1)}%)` : ""}
                      </strong>
                    </label>

                    <div className='table-style'>                    
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th className='cell-style'>
                              <span className="table-text">Weeks</span>
                            </th>
                            <th className='cell-style'>
                              <span className="table-text">Chargepeak(kW)</span>
                            </th>
                            <th className='cell-style'>
                              <span className="table-text">KWmax(€)</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {calculatedTransportCosts.KWMax !== null && calculatedTransportCosts.Charge_peak_week !== null && (
                            Array.from({ length: calculatedTransportCosts.KWMax.length }).map((_, index) => (
                              <tr key={index}>
                                <td className='cell-style'>
                                  <span className="table-text">Week {index + 1}</span>
                                </td>
                                <td className='cell-style'>
                                  <span className="table-text">{formatNumbers(calculatedTransportCosts.Charge_peak_week[index])}</span>
                                </td>
                                <td className='cell-style'>
                                  <span className="table-text">{formatNumbers(calculatedTransportCosts.KWMax[index])}</span>
                                </td>
                              </tr>
                            ))
                          )}
                          <tr className="cell-style thick-border-top">
                            <td className='cell-style'>
                              <span className="table-text"><strong>Total</strong></span>
                            </td>
                            <td className='cell-style'>
                              <span className="table-text"><strong>{formatNumbers(calculatedTransportCosts.totalChargePeakWeek)}</strong></span>
                            </td>
                            <td className='cell-style'>
                              <span className="table-text"><strong>{formatNumbers(calculatedTransportCosts.totalKWMax[0])} ({calculatedTransportCosts.totalKWMax !== null ? formatNumbers(calculatedTransportCosts.totalKWMax[1], 1) : null}%)</strong></span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <label className="table-label">
                        Vastrecht (€): <strong>
                            {calculatedTransportCosts.TotVastrecht !== null ? formatNumbers(calculatedTransportCosts.TotVastrecht[0]) : null}
                            {calculatedTransportCosts.TotVastrecht !== null && calculatedTransportCosts.TotVastrecht[1] !== null ? ` (${formatNumbers(calculatedTransportCosts.TotVastrecht[1], 1)}%)` : ""}
                        </strong>
                    </label>

                    <label className="table-label">Total transport costs (€): <strong>{calculatedTransportCosts.TotTransport !== null ? formatNumbers(calculatedTransportCosts.TotTransport) : null}</strong></label>                                        
                </div>              
              </div>
              <div className="graph-content">
                <div className="graph-content-box"> 
                  {calculatedTransportCosts.ChargePeakConfig && (
                      <div className="graph-item large">
                          <Bar data={calculatedTransportCosts.ChargePeakConfig.data} options={calculatedTransportCosts.ChargePeakConfig.options} />
                      </div>                      
                  )}
                </div>                  
              </div>
            </div>
          )}          
          {activeTab === 'tab3' && (
            <div className="result-container">
              <div className="table-content">              
                <div className="table-content-box">      
                  <label className="subtitle-label">Expensive info</label>   
                  
                  {/*random to check*/calculatedExpensiveInfo.TotProfits && (
                    <div className="field-container"> 
                        <label className="label_input">Day select</label>
                        <button className="day-button" onClick={() => handleDayButtonClick(-1)}>-</button>
                        <input 
                            className="entry_input_field_day" 
                            type="number"
                            min="1"
                            max="365"
                            onChange={handleDaySelectChange}
                            value={daySelect}
                        />
                        <button className="day-button" onClick={() => handleDayButtonClick(1)}>+</button>
                    </div>
                  )}

                  <label className="table-label">Total Revenue (€): <strong>{calculatedExpensiveInfo.TotRevenue !== null ? formatNumbers(calculatedExpensiveInfo.TotRevenue) : null}</strong></label>  
                  <label className="table-label">Total Revenue (€/MW): <strong>{calculatedExpensiveInfo.TotRevenueMW !== null ? formatNumbers(calculatedExpensiveInfo.TotRevenueMW) : null}</strong></label>  

                  <label className="table-label">
                    Total profits (€): <strong>
                      {calculatedExpensiveInfo.TotProfits !== null ? formatNumbers(calculatedExpensiveInfo.TotProfits[0]) : null}
                      {calculatedExpensiveInfo.TotProfits !== null && calculatedExpensiveInfo.TotProfits[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.TotProfits[1], 1)}%)` : ""}
                      </strong>
                  </label>     
                  <label className="table-label">
                    Total costs (€): <strong>
                      {calculatedExpensiveInfo.TotCosts !== null ? formatNumbers(calculatedExpensiveInfo.TotCosts[0]) : null}
                      {calculatedExpensiveInfo.TotCosts !== null && calculatedExpensiveInfo.TotCosts[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.TotCosts[1], 1)}%)` : ""}
                      </strong>
                  </label>  

                  <label className="table-label">Total curtailment costs (€): <strong>{calculatedExpensiveInfo.TotCurtailment !== null ? formatNumbers(calculatedExpensiveInfo.TotCurtailment) : null}</strong></label>        
                
                  <label className="table-label">Cycles: <strong>{calculatedExpensiveInfo.TotCycles !== null ? formatNumbers(calculatedExpensiveInfo.TotCycles) : null}</strong></label>
                
                  <label className="table-label">Lifespan (years): <strong>{calculatedExpensiveInfo.TotLifespan !== null ? formatNumbers(calculatedExpensiveInfo.TotLifespan) : null}</strong></label>

                  <hr />

                  <label className="table-label">
                    Revenue Imbalance (€) <strong>
                      {calculatedExpensiveInfo.RevenueImbalance !== null ? formatNumbers(calculatedExpensiveInfo.RevenueImbalance[0]) : null}
                      {calculatedExpensiveInfo.RevenueImbalance !== null && calculatedExpensiveInfo.RevenueImbalance[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.RevenueImbalance[1], 1)}%)` : ""}
                    </strong>
                  </label>

                  <label className="table-label">
                    Revenue Congestion (€) <strong>
                      {calculatedExpensiveInfo.RevenueCongestion !== null ? formatNumbers(calculatedExpensiveInfo.RevenueCongestion[0]) : null}
                      {calculatedExpensiveInfo.RevenueCongestion !== null && calculatedExpensiveInfo.RevenueCongestion[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.RevenueCongestion[1], 1)}%)` : ""}
                    </strong>
                  </label>

                  <label className="table-label">
                    Power Imbalance (MW) <strong>
                      {calculatedExpensiveInfo.PowerImbalance !== null ? formatNumbers(calculatedExpensiveInfo.PowerImbalance[0]) : null}
                      {calculatedExpensiveInfo.PowerImbalance !== null && calculatedExpensiveInfo.PowerImbalance[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.PowerImbalance[1], 1)}%)` : ""}
                    </strong>
                  </label>

                  <label className="table-label">
                    Power Congestion (MW) <strong>
                      {calculatedExpensiveInfo.PowerCongestion !== null ? formatNumbers(calculatedExpensiveInfo.PowerCongestion[0]) : null}
                      {calculatedExpensiveInfo.PowerCongestion !== null && calculatedExpensiveInfo.PowerCongestion[1] !== null ? ` (${formatNumbers(calculatedExpensiveInfo.PowerCongestion[1], 1)}%)` : ""}
                    </strong>
                  </label>

                  <hr />

                  <label className="table-label">Maximal State of Charge (MW): <strong>{inputValues.sliderValue && getParamValue(1) ? formatNumbers(parseFloat(getParamValue(1))/parseFloat(inputValues.sliderValue)) : null}</strong></label>

                </div>
              </div>
              <div className="graph-content">
                <div className="graph-content-box">      
                  {expenseGraphConfigs.cumulRevenueConfig && (
                    <div className="graph-item large">
                        <Bar data={expenseGraphConfigs.cumulRevenueConfig.data} options={expenseGraphConfigs.cumulRevenueConfig.options} />
                    </div>                      
                  )}
                  {expenseGraphConfigs.socConfig && (
                    <div className="graph-item large">
                        <Line data={expenseGraphConfigs.socConfig.data} options={expenseGraphConfigs.socConfig.options} />
                    </div>                      
                  )}
                  {expenseGraphConfigs.ImbalanceChargingConfig && (
                    <div className="graph-item large">
                        <Bar data={expenseGraphConfigs.ImbalanceChargingConfig.data} options={expenseGraphConfigs.ImbalanceChargingConfig.options} />
                    </div>                      
                  )}
                  {expenseGraphConfigs.CongestionChargingConfig && (
                    <div className="graph-item large">
                        <Bar data={expenseGraphConfigs.CongestionChargingConfig.data} options={expenseGraphConfigs.CongestionChargingConfig.options} />
                    </div>                      
                  )}
                  {expenseGraphConfigs.chargingGridRenConfig && (
                    <div className="graph-item large">
                        <Line data={expenseGraphConfigs.chargingGridRenConfig.data} options={expenseGraphConfigs.chargingGridRenConfig.options} />
                    </div>                      
                  )}
                </div>
              </div>            
            </div>
          )}
          {activeTab === 'tab4' && (
            <div className="result-container">
              <div className="table-content">              
                <div className="table-content-box">      
                  <label className="subtitle-label">Battery size comparison</label>    
                </div>
              </div>
              <div className="graph-content">
                <div className="graph-content-box">      
                  
                </div>
              </div>            
            </div>
          )}
        </div>
      </div>
    </div>
  ); 
}

export default WebApp;