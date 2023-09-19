// Necessary imports from React library and external libraries
import React, {useState, useEffect} from 'react';

import { Bar, Line } from 'react-chartjs-2';

import DropdownMenu from './components/DropdownMenu'; // Dropdown component import
import GraphService from './components/GraphService';
import requestModel from './model/requestModel';
import ImportButton from './components/ImportButton';
import { formatNumbers } from './utils';

// Style imports
import './styles/styles.css';
import './styles/style_slider.css';
import './styles/style_button.css';
import './styles/style_text.css';
import './styles/style_tab.css';

// TODO: v1.0
//graphs and results section
//is the data correct, set back to 50MW start_soc, any difference?
//Battery comparison section

//use enum with task statusses
//Save run info, elapsed time, solver time, way of solving, size of payload, etc.
//Save run to specific folder
//GOPACS automatic download CSV,If there is internet connection, automatically fetch GOPACS Data, no need for column 3,4 anymore then
//ENTSO-E fetch data automatically, no need for column 1,2 then 
//finding different solvers
//convert xlsx to csv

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

// The main component for the web application
function WebApp() {  
  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  // States for input fields and fetched data
  const [inputFields, setInputFields] = useState([
    { label: "Efficiency (%)", placeholder: "0.922", value: ""  },
    { label: "Charge_rate (MW)", placeholder: "56", value: ""  },
    { label: "Discharge_rate (MW)", placeholder: "56", value: ""  },
    { label: "Charge_cost (€)", placeholder: "41.79", value: ""  },
    { label: "Discharge_cost (€)", placeholder: "41.79", value: ""  },
    { label: "Curtailment_cost (€/MWh)", placeholder: "74.48", value: ""  },
    { label: "KWcontract_costs (€/kW)", placeholder: "13.62", value: ""  },
    { label: "KWmax_costs (€/kW)", placeholder: "0.96", value: ""  },
    { label: "Vastrecht (€/month)", placeholder: "2760", value: ""  }
  ]);
  const [sliderValue, setSliderValue] = useState(0.5); // Initial value

  // State to track app states and configurations
  const [isModelImported, setIsModelImported] = useState(false);  
  const [solveButtonText, setSolveButtonText] = useState("Solve");
  const [isSolveButtonDisabled, setIsSolveButtonDisabled] = useState(false);
  const [isServerRunning, setIsServerRunning] = useState(false);
  const [solver, setSolver] = useState("");
  const [runStatus, setRunStatus] = useState(null);

  // States for data fetched from the Excel file
  const [weeklyIntervals, setWeeklyIntervals] = useState(null);
  const [priceICharge, setPriceICharge] = useState(null);
  const [priceIDischarge, setPriceIDischarge] = useState(null);
  const [priceC, setPriceC] = useState(null);
  const [volumeC, setVolumeC] = useState(null);
  const [renewableGeneration, setRenewableGeneration] = useState(null);
  const [timesteps, setTimesteps] = useState(null);  

  const [imbalanceDetails, setImbalanceDetails] = useState(null);
  const [congestionDetails, setCongestionDetails] = useState(null);
  const [renGenDetails, setRenGenDetails] = useState(null);

  const [activeTab, setActiveTab] = useState('tab1');
  const [daySelect, setDaySelect] = useState(1);
  // Graph config
  const [KWMaxConfig, setKWMaxConfig] = useState({});
  const [priceIconfig, setPriceIConfig] = useState({});
  const [renGenConfig, setRenGenConfig] = useState({});
  const [congestionConfig, setCongestionConfig] = useState({});

  //results to fill in
  const [YearDataset, setYearDataset] = useState(null);
  const [KWContract, setKWContract] = useState(null);  
  const [KWMax, setKWMax] = useState(null);
  const [totalKWMax, setTotalKWMax] = useState([0,0]);
  const [Charge_peak_week, setChargePeakWeek] = useState(null);
  const [totalChargePeakWeek, setTotalChargePeakWeek] = useState(0);
  const [TotCurtailment, setTotCurtailment] = useState(null);
  const [TotTransport, setTotTransport] = useState(null);
  const [TotVastrecht, setTotVastrecht] = useState(null);
  const [TotProfits, setTotProfits] = useState(null);
  const [TotRevenue, setTotRevenue] = useState(null);
  const [TotCosts, setTotCosts] = useState(null);
  
  // Handle the change of user inputs
  const handleInputChange = (index, event) => {
    const newInputFields = [...inputFields];
    newInputFields[index].value = event.target.value;
    setInputFields(newInputFields);
  };

  const handleDaySelectChange = (event) => {
    let value = parseInt(event.target.value);
    value = Math.min(365, Math.max(1, value || 1));  // Ensure value is between 1 and 365

    console.log("Day selected:", value);
    setDaySelect(value);
    updateGraphsForDay(value);
  };

  const handleDayButtonClick = (increment) => {
    const newValue = Math.min(365, Math.max(1, daySelect + increment)); // Ensure value is between 1 and 365
    setDaySelect(newValue);
    updateGraphsForDay(newValue);
  };

  const updateGraphsForDay = (day) => {
    if (priceICharge && priceIDischarge && priceC && volumeC && renewableGeneration && timesteps) {
      // Graph Charge, discharge
      setPriceIConfig(GraphService.PriceIchargeChart(priceICharge, priceIDischarge, day));
      // Graph congestion
      setCongestionConfig(GraphService.CongestionChart(priceC, volumeC, day));
      // Graph Ren Gen
      setRenGenConfig(GraphService.RenGenChart(renewableGeneration, day));
    }
  } 

  // Function to check the server status
  const checkServerStatus = () => {
    console.log("rendering webapp")    

    fetch('/get_state')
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
        setIsServerRunning(true); // Set the state to indicate that the server is running

        fetchResults();
      } else {
        console.error("Server is not running.");
        setIsServerRunning(false); // Set the state to indicate that the server is not running
      }
      setIsLoading(false);
    })
    .catch(error => {
      console.error("Error:", error);
      console.error("Server is not reachable.");
      setIsServerRunning(false); // Set the state to indicate that the server is not reachable
      setIsLoading(false);
    });   
  };

  const fetchResults = () => {
    //get last results to test with
    fetch('/get_last_results')
    .then(response => {
      if (!response.ok) {
        console.log("No last results found.")
      }
      return response.json();
    })
    .then(data => {
      console.log("data", data) 
      if (data && data.state && data.state === 'SUCCESS') {
        handleResults(data);
      }
    }) 
  };

  // Check server status upon component mounting
  useEffect(() => {
    if (isLoading) checkServerStatus();
  }, [isLoading]);

  const handleSolveClick = () => {
    if (priceICharge && priceIDischarge && priceC && volumeC && renewableGeneration && timesteps) {
        const startTime = Date.now();        
        setIsSolveButtonDisabled(true);
        setSolveButtonText("Solving...");

        const payload = new requestModel({
          YearDataset,
          timesteps,
          priceICharge,
          priceIDischarge,
          priceC,
          volumeC,
          renewableGeneration,
          finalEntries: inputFields.map(field => field.value || parseFloat(field.placeholder)),
          bess_cvalue: parseFloat(sliderValue),
          weeklyIntervals,
          solver
        });

        //TODO: check for wrong data types, if so, return error, null

        console.log("payload", payload)

        fetch('/compute_model', {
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
          console.log("Task ID:", taskId.toString());

          let iterationCount = 0;
        
          const pollStatus = () => {
            fetch(`/compute_status/${taskId}`)
            .then(response => {
              if (response.status === 404) {
                console.log("Task not found. Stopping polling.");
                clearInterval(interval); // Stop polling
                return Promise.reject("Task not found");
              }
              return response.json();
            })
            .then(statusData => {
              if (statusData.state === 'SUCCESS') {
                console.log(`Task Status: completed`);
                // Handle the result from the server here
                console.log("Computation results: ", statusData);
        
                setSolveButtonText("Solve");
                const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places
                console.log(`Solving took ${timeTakenInMinutes} minutes.`);

                setRunStatus(`Model solved in ${timeTakenInMinutes} min.`);
                
                setIsSolveButtonDisabled(false);

                clearInterval(interval);

                handleResults(statusData);
              } else if (statusData.state === 'FAILURE') { //not used
                console.error("Error: Computation failed.");
                setSolveButtonText("Error! Try Again.");
                setIsSolveButtonDisabled(false);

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
              setSolveButtonText("Error! Try Again.");
              setIsSolveButtonDisabled(false);
            });
            // Increment the counter after each iteration
            iterationCount++;

            // After 5 iterations, change the polling interval to 10 seconds
            if (iterationCount === 10) {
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
          setSolveButtonText("Error! Try Again.");
          setIsSolveButtonDisabled(false);
        });
    } else {
      console.error("Error: not all data has been imported.");
    }    
  };

  const handleResults = (results) => {    
    const payload = results.payload;

    //KWContract
    const charge_peak = results.model_variables.grid_charge_peak_value;
    const KWContract_temp = charge_peak * payload.kwcontract_costs * 1000;
    
    //Chargepeak
    const charge_peak_week = results.model_variables.grid_max_charge_peak_values.map(value => value * 1000);;
    setChargePeakWeek(charge_peak_week);
    //total chargepeak
    const totalChargePeakWeek_temp = charge_peak_week.reduce((a, b) => a + b, 0);
    setTotalChargePeakWeek(totalChargePeakWeek_temp);
    //Chargepeak * KWMax
    const KWMax_week = charge_peak_week.map(value => value * payload.kwmax_costs);
    setKWMax(KWMax_week);
    //total KWMax
    const totalKWMax_temp = KWMax_week.reduce((a, b) => a + b, 0);    

    //Totaal vastrecht
    const vastrecht_temp = parseFloat(payload.vastrecht) * 12;    

    //Total transport costs
    const TotTransport_temp = KWContract_temp + totalKWMax_temp + vastrecht_temp;
    setTotTransport(TotTransport_temp);    

    const vastrechtshare = 100 * vastrecht_temp / TotTransport_temp;
    setTotVastrecht([vastrecht_temp, vastrechtshare]);

    const KWMaxShare = 100 * totalKWMax_temp / TotTransport_temp;
    setTotalKWMax([totalKWMax_temp, KWMaxShare]);

    const KWContractShare = 100 * KWContract_temp / TotTransport_temp;
    setKWContract([KWContract_temp, KWContractShare]);
    
    //Total revenue
    const total_revenue_temp = results.model_variables.Revenue.reduce((a, b) => a + b, 0);
    setTotRevenue(total_revenue_temp);

    //Total profits
    const total_profits_temp = results.model_variables.Profit.reduce((a, b) => a + b, 0);
    const total_profits_share = 100 * total_profits_temp / total_revenue_temp;
    setTotProfits([total_profits_temp, total_profits_share]);

    //Total costs
    const total_costs = total_revenue_temp - total_profits_temp;
    const total_costs_share = 100 * total_costs / total_revenue_temp;
    setTotCosts([total_costs, total_costs_share]);

    //Total curtailment costs
    const Curtailment_temp = results.model_variables.curtailment_values;
    const TotCurtailment_temp = Curtailment_temp.reduce((a, b) => a + b, 0);
    setTotCurtailment(TotCurtailment_temp);

    //Graph KWMax
    const KWMaxconfigtemp = GraphService.KWMaxBarChart(KWMax_week);
    setKWMaxConfig(KWMaxconfigtemp);    
  };
  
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

            {inputFields.map((field, index) => (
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
              <label className="slider-label" htmlFor="bess-slider">Bess ratio {sliderValue} C</label>
              <input type="range" id="bess-slider" name="bess-slider" min="0.25" max="2" step="0.25" value={sliderValue} onChange={(e) => setSliderValue(e.target.value)} />
            </div>

            <hr />

            <ImportButton 
              setYearDataset={setYearDataset}
              setIsModelImported={setIsModelImported}
              setWeeklyIntervals={setWeeklyIntervals}
              setPriceICharge={setPriceICharge}
              setPriceIDischarge={setPriceIDischarge}
              setPriceC={setPriceC}
              setVolumeC={setVolumeC}
              setRenewableGeneration={setRenewableGeneration}
              setTimesteps={setTimesteps}
              setPriceIConfig={setPriceIConfig}
              setRenGenConfig={setRenGenConfig}
              setImbalanceDetails={setImbalanceDetails}
              setCongestionDetails={setCongestionDetails}
              setRenGenDetails={setRenGenDetails}
              setCongestionConfig={setCongestionConfig}
            />
            <div className="button-container">
              <label className="slider-label">Solver</label>
              <DropdownMenu setSolver={setSolver} />
            </div>

            <div className="solve-button-container">
              <button className="button" style={{ width: "100%"}} onClick={handleSolveClick} disabled={solver==="" || !isModelImported || isSolveButtonDisabled || !isServerRunning}>
                {solveButtonText}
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

                  <label className="table-label">Year dataset: <strong>{YearDataset !== null ? YearDataset : null}</strong></label>   

                  {isModelImported && (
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

                  <label className="table-label">Maximum (€): <strong>{imbalanceDetails !== null && formatNumbers(imbalanceDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (€): <strong>{imbalanceDetails !== null && formatNumbers(imbalanceDetails[1])}</strong></label>   
                  <label className="table-label">Average (€): <strong>{imbalanceDetails !== null && formatNumbers(imbalanceDetails[2])}</strong></label>   

                  <hr />

                  <label className="table-label"><strong>Congestion market</strong></label>   

                  <label className="table-label">Maximum (€): <strong>{congestionDetails !== null && formatNumbers(congestionDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (€): <strong>{congestionDetails !== null && formatNumbers(congestionDetails[1])}</strong></label>   
                  <label className="table-label">Average (€): <strong>{congestionDetails !== null && formatNumbers(congestionDetails[2])}</strong></label>
                  <label className="table-label">Occurance (%): <strong>{congestionDetails !== null && formatNumbers(congestionDetails[3])}</strong></label>

                  <hr />

                  <label className="table-label"><strong>Renewable generation</strong></label>   

                  <label className="table-label">Maximum (MW): <strong>{renGenDetails !== null && formatNumbers(renGenDetails[0])}</strong></label>   
                  <label className="table-label">Minimum (MW): <strong>{renGenDetails !== null && formatNumbers(renGenDetails[1])}</strong></label>   
                  <label className="table-label">Average (MW): <strong>{renGenDetails !== null && formatNumbers(renGenDetails[2])}</strong></label>   


                </div>
              </div>
              <div className="graph-content">
                <div className="graph-content-box"> 
                  {priceIconfig.data && priceIconfig.options && (
                    <div className="graph-item large">
                        <Bar data={priceIconfig.data} options={priceIconfig.options} />
                    </div>                      
                  )}

                  {congestionConfig.data && congestionConfig.options && (
                    <div className="graph-item large">
                        <Bar data={congestionConfig.data} options={congestionConfig.options} />
                    </div>                      
                  )}

                  {renGenConfig.data && renGenConfig.options && (
                    <div className="graph-item large">
                        <Line data={renGenConfig.data} options={renGenConfig.options} />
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
                          {KWContract !== null ? formatNumbers(KWContract) : null}
                          {KWContract !== null && KWContract[1] !== null ? ` (${formatNumbers(KWContract[1], 1)}%)` : ""}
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
                          {KWMax !== null && Charge_peak_week !== null && (
                            Array.from({ length: KWMax.length }).map((_, index) => (
                              <tr key={index}>
                                <td className='cell-style'>
                                  <span className="table-text">Week {index + 1}</span>
                                </td>
                                <td className='cell-style'>
                                  <span className="table-text">{formatNumbers(Charge_peak_week[index])}</span>
                                </td>
                                <td className='cell-style'>
                                  <span className="table-text">{formatNumbers(KWMax[index])}</span>
                                </td>
                              </tr>
                            ))
                          )}
                          <tr className="cell-style thick-border-top">
                            <td className='cell-style'>
                              <span className="table-text"><strong>Total</strong></span>
                            </td>
                            <td className='cell-style'>
                              <span className="table-text"><strong>{formatNumbers(totalChargePeakWeek)}</strong></span>
                            </td>
                            <td className='cell-style'>
                              <span className="table-text"><strong>{formatNumbers(totalKWMax[0])} ({totalKWMax !== null ? formatNumbers(totalKWMax[1], 1) : null}%)</strong></span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <label className="table-label">
                        Vastrecht (€): <strong>
                            {TotVastrecht !== null ? formatNumbers(TotVastrecht[0]) : null}
                            {TotVastrecht !== null && TotVastrecht[1] !== null ? ` (${formatNumbers(TotVastrecht[1], 1)}%)` : ""}
                        </strong>
                    </label>

                    <label className="table-label">Total transport costs (€): <strong>{TotTransport !== null ? formatNumbers(TotTransport) : null}</strong></label>                                        
                </div>              
              </div>
              <div className="graph-content">
                <div className="graph-content-box"> 
                  {KWMaxConfig.data && KWMaxConfig.options && (
                      <div className="graph-item large">
                          <Bar data={KWMaxConfig.data} options={KWMaxConfig.options} />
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

                  <label className="table-label">Total Revenue (€): <strong>{TotRevenue !== null ? formatNumbers(TotRevenue) : null}</strong></label>  
                  <label className="table-label">
                    Total profits (€): <strong>
                      {TotProfits !== null ? formatNumbers(TotProfits[0]) : null}
                      {TotProfits !== null && TotProfits[1] !== null ? ` (${formatNumbers(TotProfits[1], 1)}%)` : ""}
                      </strong>
                  </label>     
                  <label className="table-label">
                    Total costs (€): <strong>
                      {TotCosts !== null ? formatNumbers(TotCosts[0]) : null}
                      {TotCosts !== null && TotCosts[1] !== null ? ` (${formatNumbers(TotCosts[1], 1)}%)` : ""}
                      </strong>
                  </label>  

                  <label className="table-label">Total curtailment costs (€): <strong>{TotCurtailment !== null ? formatNumbers(TotCurtailment) : null}</strong></label>        
                </div>
              </div>
              <div className="graph-content">
                <div className="graph-content-box">      
                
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