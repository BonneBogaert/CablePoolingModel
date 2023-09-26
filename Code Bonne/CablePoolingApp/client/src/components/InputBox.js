import React from 'react';
import ImportButton from './ImportButton';
import DropdownMenu from './DropdownMenu'; // Dropdown component import
import requestModel from '../model/requestModel';
import * as XLSX from 'xlsx';

function InputBox ({inputValues, setInputValues, isModelImported, setIsModelImported, windSolarChecked, setWindSolarChecked, isSolving, setIsSolving, runStatus, setRunStatus, taskId, setTaskId, handleResults, checkIfAllowedToSolve, resultsSolver, isServerRunning}) {
  //-------------------------------FUNCTIONS---------------------------------------  

  const scenario1 = {
    id: 99, // unique id for kwmax scenarios
    name: '2023',
    kwmax: 1.46,
    kwcontract: 20.51
  }

  const scenario2 = {
    id: 99,
    name: '2024',
    kwmax: 2.68,
    kwcontract: 38.05
  }

  // Handle the change of user inputs
  const handleInputChange = (index, event) => {
      const newInputValues = [...inputValues.batteryparams];
      newInputValues[index].value = event.target.value;

      setInputValues({
      ...inputValues,
      batteryparams: newInputValues
      });
  };

  // Handle the click of the "Scrape data" button
  // Fetch data from GOPACS from backend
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

  // Handle the change of the wind and solar checkboxes
  const windSolarCheckbox = (index) => (event) => {
    const newWindSolarChecked = [...windSolarChecked];
    newWindSolarChecked[index] = event.target.checked;
    setWindSolarChecked(newWindSolarChecked);
    checkIfAllowedToSolve(newWindSolarChecked, isServerRunning);
  };

  // Change style of button depending on solving state
  const getButtonClassName = (isSolving) => {
    switch (isSolving) {
      case 2: 
      case 5:
        return "cancel-button";
      case 4: return "error-button";
      default: return "";
    }
  };
  
  //Change text of button depending on solving state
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

  // Handle the click of the "Solve" button
  const handleSolveClick = () => {
    if (isSolving === 0) { //If solve is clicked when it is not allowed, normally impossible
      console.error("Error: not allowed to solve, not all data is ready.");
    } else if (isSolving === 1 || isSolving === 4 || isSolving === 3) { //If allowed to solve or trying again after error, or after solve      
      const allDatasetValuesFilled = Object.values(inputValues.dataset).every(value => value !== null);

      if (allDatasetValuesFilled) {
          const startTime = Date.now();   
          setIsSolving(2);   
          setRunStatus("Starting computation...");

          const scenarios = null;/*[scenario1, scenario2]*/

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
              scenarios: scenarios,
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
              .then(Data => {
                if (Data.status === 'SUCCESS') {
                  console.log(`Task Status: completed`);
                  // Handle the result from the server here
                  console.log("Computation results: ", Data);
          
                  setIsSolving(3);
                  const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places
                  console.log(`Solving took ${timeTakenInMinutes} minutes.`);

                  setRunStatus(`Model solved in ${timeTakenInMinutes} min.`);
                  
                  clearInterval(interval);

                  handleResults(Data);
                } else if (Data.status === 'FAILURE') { //not used
                  console.error("Error: Computation failed.");
                  setIsSolving(4);

                  clearInterval(interval);
                } else if (Data.status === 'STOPPED') { //not used
                  console.log("Computation stopped");
                  setRunStatus("Computation stopped.")
                  setIsSolving(1);

                  clearInterval(interval);
                } else {
                  console.log(`Task Status: pending, ${Data.run_status}`);
                  //Get specific status
                  if (Data.run_status) {
                    setRunStatus(Data.run_status)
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
    } else if (isSolving === 2) { // If cancelling the solve
      setIsSolving(5);
      //cancelling back end, waiting for cancel
      fetch(`/cablepooling/compute_model/stop/${taskId}`, {
        method: 'POST',
      });
    } else {
      console.error("Error: undefined solving state");
    }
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
    const headers = Object.keys(resultsSolver);
    ws_data.push(headers);

    // Get the length of the longest array in resultsSolver
    const maxRows = Math.max(...headers.map(h => Array.isArray(resultsSolver[h]) ? resultsSolver[h].length : 0));

    // Fill in the worksheet data
    for (let i = 0; i < maxRows; i++) {
      const row = headers.map(h => resultsSolver[h][i] !== undefined ? resultsSolver[h][i] : '');
      ws_data.push(row);
    }

    // Create a worksheet and append to workbook
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    XLSX.utils.book_append_sheet(wb, ws, "Results");

    // Use XLSX.writeFile to trigger a client-side download
    XLSX.writeFile(wb, fileName);
  };

  //-------------------------------RENDER---------------------------------------
  return (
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

          {isModelImported && (
            <div className="field-container">
              <label className="label_input" htmlFor="customCheckboxWind">Wind</label>
              <div className="checkbox-container">
                <input 
                  type="checkbox" 
                  id="customCheckboxWind" 
                  className="styled-checkbox" 
                  disabled={false}
                  defaultChecked={windSolarChecked[0]}
                  onChange={windSolarCheckbox(0)}
                />
              </div>
            </div>
          )}
          {isModelImported && (
            <div className="field-container">
              <label className="label_input" htmlFor="customCheckboxSolar">Solar</label>
              <div className="checkbox-container">
                <input 
                  type="checkbox" 
                  id="customCheckboxSolar" 
                  className="styled-checkbox" 
                  disabled={false}
                  defaultChecked={windSolarChecked[1]}
                  onChange={windSolarCheckbox(1)}
                />
              </div>
            </div>
          )}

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
              style={{ flex: 8 }} 
              onClick={handleSolveClick} 
              disabled={isSolving === 0}
            >
              {getButtonText(isSolving)}
            </button>

            {isSolving === 3 && (
              <button 
                className="save-button" 
                onClick={handleSaveClick}
              >
                <img src="cablepooling/img/saveicon.png" alt="" />
              </button>
            )}
          </div>

          {runStatus != null && (<label className="info-label">Status: <strong>{runStatus}</strong></label>)}
        </div>  
      </div>
  );
}

export default InputBox