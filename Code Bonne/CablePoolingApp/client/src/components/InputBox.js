import React, { useState } from "react";
import ImportButton from "./ImportButton";
import requestModel from "../model/requestModel";
import ScenarioBox from "./ScenarioBox";
import { formatNumbers } from "../utils";

import "../styles/style_dropdown.css";

function InputBox({
  inputValues,
  setInputValues,
  setIsModelImported,
  windSolarChecked,
  setWindSolarChecked,
  isSolving,
  setIsSolving,
  runStatus,
  setRunStatus,
  sessionId,
  setSessionId,
  handleResults,
  checkIfAllowedToSolve,
  isServerRunning,
  setResultsSolver,
  setCalculatedTransportCosts,
  setCalculatedExpensiveInfo,
  setExpenseGraphConfigs,
  handleSaveClick,
  fetchData,
  setFetchData,
}) {
  //-------------------------------FUNCTIONS---------------------------------------

  const [isSolverMenuOpen, setIsSolverMenuOpen] = useState(false);
  const [isYearMenuOpen, setIsYearMenuOpen] = useState(false);

  const [activeTabInput, setActiveTabInput] = useState("tab1");

  const selectedSolverText = "Select Solver";
  const selectedYearText = "Select Year";

  const [selectedSolver, setSelectedSolver] = useState("gurobi");
  const [selectedYear, setSelectedYear] = useState(selectedYearText);

  const solverOptions = ["gurobi", "CBC", "GLPK", "CPLEX"];
  const yearOptions = [2022, 2023, 2024, 2025, 2026];
  const [yearScenarioOptions, setYearScenarioOptions] = useState(yearOptions); // Array of years

  //For voltage 110kV and 150kV, Tennet
  //TODO: Fetch automatically from some API?
  const kw_contract = [13.62, 20.51, 37.94, 43.64, 50.18];
  const kw_max = [0.97, 1.46, 2.7, 3.11, 3.57];
  const fixedcharge = [2760, 2760, 2760, 2760, 2760];

  const [isScenarioMenuOpen, setIsScenarioMenuOpen] = useState(false);
  const [isYearScenarioMenuOpen, setIsYearScenarioMenuOpen] = useState([]); // Array of booleans
  const [selectedYearScenario, setSelectedYearScenario] = useState([]); // Array of selected years
  const [scenarios, setScenarios] = useState([]);

  const importText = "Import model";
  const [buttonText, setButtonText] = useState(importText);

  // Handle the change of user inputs
  const handleInputChange = (index, event) => {
    const newInputValues = [...inputValues.batteryparams];
    newInputValues[index].value = event.target.value;

    setInputValues({
      ...inputValues,
      batteryparams: newInputValues,
    });
  };

  // Handle the click of the "Scrape data" button
  // Fetch data from GOPACS from backend
  const handleGOPACSclick = () => {
    const year = inputValues.YearDataset;

    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("GOPACS fetching");

    fetch(`/cablepooling/scrape/${year}`)
      .then((response) => {
        if (response.status === 200) {
          return response.json();
        } else {
          throw new Error("Server is not reachable.");
        }
      })
      .then((data) => {
        if (data.state === "SUCCESS") {
          console.log("GOPACS success");
          console.log("GOPACS data", data.gopacs);

          setInputValues((prevState) => ({
            ...prevState,
            dataset: {
              ...prevState.dataset,
              priceC: data.gopacs.Price,
              volumeC: data.gopacs.Volume,
            },
          }));
        } else {
          console.error("GOPACS failed");
        }
      })
      .catch((error) => {
        console.error("Gopacs Error:", error);
      });
  };

  const handleENTSOEclick = () => {
    const year = inputValues.YearDataset;

    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("ENTSO-E scraping");
  };

  // Handle the change of the wind and solar checkboxes
  const windSolarCheckbox = (index) => (event) => {
    const newWindSolarChecked = [...windSolarChecked];
    newWindSolarChecked[index] = event.target.checked;
    setWindSolarChecked(newWindSolarChecked);
    checkIfAllowedToSolve(newWindSolarChecked, isServerRunning, inputValues.batteryparams);
  };

  // Change style of button depending on solving state
  const getButtonClassName = (isSolving) => {
    switch (isSolving) {
      case 2:
      case 5:
        return "cancel-button";
      case 4:
        return "error-button";
      default:
        return "";
    }
  };

  //Change text of button depending on solving state
  const getButtonText = (isSolving) => {
    switch (isSolving) {
      case 0:
        return "Input incomplete";
      case 1:
        return "Solve";
      case 2:
        return "Cancel";
      case 3:
        return "Solved!";
      case 4:
        return "Error! Try Again";
      case 5:
        return "Cancelling...";
      default:
        return "Solve";
    }
  };

  // Handle the click of the "Solve" button
  const handleSolveClick = () => {
    if (isSolving === 0) {
      //If solve is clicked when it is not allowed, normally impossible
      console.error("Error: not allowed to solve, not all data is ready.");
    } else if (isSolving === 1 || isSolving === 4 || isSolving === 3) {
      //If allowed to solve or trying again after error, or after solve
      const allDatasetValuesFilled = Object.values(inputValues.dataset).every((value) => value !== null);

      if (allDatasetValuesFilled) {
        const startTime = Date.now();
        setIsSolving(2);
        setRunStatus("Starting computation...");

        setFetchData(null);

        const formatPayloadForModel = () => {
          const batteryParameters = inputValues.batteryparams.reduce((acc, field, index) => {
            acc[index] = field.value ? parseFloat(field.value) : parseFloat(field.placeholder);
            return acc;
          }, []);

          return {
            ...inputValues.dataset,
            finalEntries: batteryParameters,
            bess_cvalue: parseFloat(inputValues.sliderValue),
            solver: inputValues.solver,
            scenarios: scenarios,
            YearDataset: inputValues.YearDataset,
          };
        };

        const payload = new requestModel(formatPayloadForModel());

        //TODO: check for wrong data types, if so, return error, null

        console.log("payload", payload);

        fetch("/cablepooling/compute_model", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        })
          .then((response) => {
            console.log("response", response);

            setResultsSolver({});
            setCalculatedTransportCosts({});
            setCalculatedExpensiveInfo({});
            setExpenseGraphConfigs({});

            return response.json(); // Return the Promise here
          })
          .then((data) => {
            const sessionId = data.session_id;
            setSessionId(sessionId);
            console.log("Session ID:", sessionId.toString());

            const taskIds = data.task_ids;
            console.log("Task ID:", taskIds);

            let iterationCount = 0;

            let taskCount = 1;

            const pollStatus = () => {
              fetch(`/cablepooling/compute_status/${sessionId}`)
                .then((response) => {
                  if (response.status === 404) {
                    console.log("Session not found. Stopping polling.");
                    clearInterval(interval); // Stop polling
                    return Promise.reject("Session not found");
                  } else if (response.status === 500) {
                    console.log("Server error. Stopping polling.");
                    clearInterval(interval); // Stop polling
                    return Promise.reject("Server error");
                  }
                  return response.json();
                })
                .then((Data) => {
                  if (Data.status === "COMPLETED") {
                    console.log(`Session Status: completed`);

                    setIsSolving(3);
                    const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places
                    console.log(`Solving took ${timeTakenInMinutes} minutes.`);

                    setRunStatus(`Model solved in ${timeTakenInMinutes} min.`);

                    clearInterval(interval);
                  } else if (Data.status === "SENT") {
                    console.log(`Task Status: Done`);
                    // Handle the result from the server here
                    console.log("Computation results: ", Data);

                    handleResults(Data, Data.taskID);
                    taskCount++;
                  } else if (Data.status === "FAILURE") {
                    //not used
                    console.error("Error: Computation failed.");
                    setIsSolving(4);

                    clearInterval(interval);
                  } else if (Data.status === "STOPPED") {
                    //not used
                    console.log("Computation stopped");
                    setRunStatus("Computation stopped.");
                    setIsSolving(1);

                    clearInterval(interval);
                  } else if (Data.status === "PENDING") {
                    //CHeck if there are multiple taskIds and if so, attach a count numer to the run-status
                    if (taskIds.length > 1) {
                      setRunStatus(`${Data.run_status} (Task ${taskCount})`);
                      console.log(`Task Status: pending, ${Data.run_status} (Task ${taskCount})`);
                    } else {
                      setRunStatus(Data.run_status);
                      console.log(`Task Status: pending, ${Data.run_status}`);
                    }
                  } else {
                    console.error("Error: undefined status");
                    setIsSolving(4);
                    clearInterval(interval); // Stop polling
                  }
                })
                .catch((error) => {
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

            let interval;

            // Wrap the initial poll and the interval setting inside a setTimeout
            setTimeout(() => {
              // Execute the initial poll
              pollStatus();

              // Start the periodic polling
              interval = setInterval(pollStatus, 3000);
            }, 500); // Delay of 500 milliseconds
          })
          .catch((error) => {
            console.error("Error:", error);
            setIsSolving(4);
          });
      } else {
        console.error("Error: not all data has been imported.");
        setIsSolving(0);
      }
    } else if (isSolving === 2) {
      // If cancelling the solve
      setIsSolving(5);
      //cancelling back end, waiting for cancel
      fetch(`/cablepooling/compute_model/stop/${sessionId}`, {
        method: "POST",
      });
    } else {
      console.error("Error: undefined solving state");
    }
  };

  const handleFetchData = (fetchData) => {
    console.log("Saved data", fetchData);

    // Loop through the keys (taskIDs) in data
    Object.keys(fetchData).forEach((taskID) => {
      const taskData = fetchData[taskID];

      // Check if this task has status 'SENT'
      if (taskData && taskData.status && taskData.status === "SENT") {
        handleResults(taskData, taskID);
      }
    });
    setFetchData(null);
  };

  const handleYearClick = (index, option) => () => {
    setSelectedYear(option);
    setIsYearMenuOpen(false);

    const batteryParameters = inputValues.batteryparams.map((param, i) => {
      if (i === 5) {
        return { ...param, placeholder: kw_contract[index] };
      } else if (i === 6) {
        return { ...param, placeholder: kw_max[index] };
      } else if (i === 7) {
        return { ...param, placeholder: fixedcharge[index] };
      }
      return param; // Return unchanged for other params
    });

    setInputValues((prevState) => ({
      ...prevState,
      batteryparams: batteryParameters, // Notice the key here
      YearDataset: option,
    }));

    checkIfAllowedToSolve(windSolarChecked, isServerRunning, batteryParameters);

    //yearScenarioOptions should be the same as yearOptions excluding the chosen year
    const newYearScenarioOptions = [...yearOptions];
    newYearScenarioOptions.splice(index, 1);
    setYearScenarioOptions(newYearScenarioOptions);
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

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="content-box small">
      <div className="box-content">
        <div className="tabs-container">
          <button className={`tabscenario ${activeTabInput === "tab1" ? "active" : ""}`} id="tab1" onClick={() => setActiveTabInput("tab1")}>
            Default
          </button>
          <button className={`tabscenario ${activeTabInput === "tab2" ? "active" : ""}`} id="tab2" onClick={() => setActiveTabInput("tab2")}>
            Scenarios
          </button>
        </div>

        <hr />

        {activeTabInput === "tab1" && (
          <>
            <div className="box-title">Scenario 1</div>

            <div className="button-container extra-spacing">
              <label className="button-label">Year to solve</label>
              <div className="dropdown-menu">
                <button
                  onClick={() => setIsYearMenuOpen(!isYearMenuOpen)}
                  className={`dropdown-button ${selectedYear !== selectedYearText ? "" : "action-needed-button"}`}
                >
                  {selectedYear}
                </button>

                {isYearMenuOpen && (
                  <div className="dropdown-options">
                    {yearScenarioOptions.map((option, index) => (
                      <div key={index + "  yeardropdown"} onClick={handleYearClick(index, option)} className="dropdown-option">
                        {option}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {inputValues.batteryparams.map((field, index) => (
              <>
                {index === 1 ? (
                  <div className="slider-container">
                    <label className="slider-label" htmlFor="bess-slider">
                      Bess ratio {inputValues.sliderValue} C
                    </label>
                    <input
                      type="range"
                      id="bess-slider"
                      name="bess-slider"
                      min="0.25"
                      max="2"
                      step="0.25"
                      value={inputValues.sliderValue}
                      onChange={(e) =>
                        setInputValues({
                          ...inputValues,
                          sliderValue: e.target.value,
                        })
                      }
                    />
                  </div>
                ) : null}
                <div
                  key={index + "  batteryparams"}
                  className={`field-container ${index === 0 || index === 4 || index === 7 ? "extra-spacing" : ""}`}
                >
                  <label className="label_input" htmlFor={`input${index}`}>
                    {field.label}
                  </label>
                  <input
                    className="entry_input_field"
                    type="number"
                    id={`input${index}`}
                    placeholder={field.placeholder}
                    //value={field.value}
                    onChange={(event) => handleInputChange(index, event)}
                    onInput={(event) => {
                      const value = event.target.value;
                      if (value && !/^[\d]*\.?[\d]*$/.test(value)) {
                        event.target.setCustomValidity("Only decimal numbers are allowed.");
                      } else {
                        event.target.setCustomValidity("");
                      }
                    }}
                    pattern="^[0-9]*[.,]?[0-9]*$"
                    title="Only decimal numbers are allowed"
                  />
                </div>
                {index === 1 ? (
                  <label className="table-label extra-spacing">
                    Maximal State of Charge (MWh):{" "}
                    <strong>
                      {inputValues.sliderValue && getParamValue(1)
                        ? formatNumbers(parseFloat(getParamValue(1)) / parseFloat(inputValues.sliderValue))
                        : null}
                    </strong>
                  </label>
                ) : null}
                {index === 8 ? <hr /> : null}
              </>
            ))}

            <hr />

            <ImportButton
              setInputValues={setInputValues}
              setIsModelImported={setIsModelImported}
              importText={importText}
              buttonText={buttonText}
              setButtonText={setButtonText}
            />

            <div className="checkbox-group-container">
              <label className="label_input" htmlFor="customCheckboxWind">
                Wind
              </label>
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

              <label className="label_input" htmlFor="customCheckboxSolar">
                Solar
              </label>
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

            <div className="button-container">
              <label className="button-label">ENTSO-E</label>
              <button className="button" onClick={handleENTSOEclick}>
                Imbalance data
              </button>
            </div>

            <div className="button-container">
              <label className="button-label">GOPACS</label>
              <button className="button" onClick={handleGOPACSclick}>
                Congestion data
              </button>
            </div>

            <hr />

            <div className="button-container">
              <label className="slider-label">Solver</label>

              <div className="dropdown-menu">
                <button
                  onClick={() => setIsSolverMenuOpen(!isSolverMenuOpen)}
                  className={`dropdown-button ${selectedSolver !== selectedSolverText ? "" : "action-needed-button"}`}
                >
                  {selectedSolver}
                </button>

                {isSolverMenuOpen && (
                  <div className="dropdown-options">
                    {solverOptions.map((option, index) => (
                      <div
                        key={index + " solveroptions"}
                        onClick={() => {
                          setSelectedSolver(option);
                          setIsSolverMenuOpen(false);

                          setInputValues((prevState) => ({
                            ...prevState,
                            solver: option,
                          }));
                        }}
                        className="dropdown-option"
                      >
                        {option}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="solve-button-container">
              {fetchData && (
                <button className="save-button" onClick={() => handleFetchData(fetchData)}>
                  <img src="cablepooling/img/import.png" alt="" />
                </button>
              )}

              <button className={`button ${getButtonClassName(isSolving)}`} style={{ flex: 8 }} onClick={handleSolveClick} disabled={isSolving === 0}>
                {getButtonText(isSolving)}
              </button>

              {isSolving === 3 && (
                <button className="save-button" onClick={() => handleSaveClick}>
                  <img src="cablepooling/img/saveicon.png" alt="" />
                </button>
              )}
            </div>

            {runStatus != null && (
              <label className="info-label">
                Status: <strong>{runStatus}</strong>
              </label>
            )}
          </>
        )}
        {activeTabInput === "tab2" && (
          <ScenarioBox
            inputValues={inputValues}
            isScenarioMenuOpen={isScenarioMenuOpen}
            setIsScenarioMenuOpen={setIsScenarioMenuOpen}
            isYearMenuOpen={isYearScenarioMenuOpen}
            setIsYearMenuOpen={setIsYearScenarioMenuOpen}
            selectedYear={selectedYearScenario}
            setSelectedYear={setSelectedYearScenario}
            scenarios={scenarios}
            setScenarios={setScenarios}
            kw_contract={kw_contract}
            kw_max={kw_max}
            fixedcharge={fixedcharge}
            yearScenarioOptions={yearScenarioOptions}
            selectedYearText={selectedYearText}
            yearOptions={yearOptions}
            setYearScenarioOptions={setYearScenarioOptions}
          />
        )}
      </div>
    </div>
  );
}

export default InputBox;
