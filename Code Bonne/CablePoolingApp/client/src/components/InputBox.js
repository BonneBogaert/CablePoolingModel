import React, { useState } from "react";
import requestModel from "../model/requestModel";
import { formatNumbers } from "../utils";
import ImportButton from "./ImportButton";

import "../styles/style_dropdown.css";

function InputBox({
  inputValuesTemplate,
  inputValuesList,
  setInputValuesList,
  isModelImported,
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
  resetAll,
  handleSaveClick,
  fetchData,
  setFetchData,
  setDataset,
  setSolver,
  solver,
}) {
  //-------------------------------FUNCTIONS---------------------------------------

  //For voltage 110kV and 150kV, Tennet
  //TODO: Fetch automatically from some API?
  const yearOptions = [2022, 2023, 2024, 2025, 2026];
  const kw_contract = [13.62, 20.51, 37.94, 43.64, 50.18];
  const kw_max = [0.97, 1.46, 2.7, 3.11, 3.57];
  const fixedcharge = [2760, 2760, 2760, 2760, 2760];
  const solverOptions = ["gurobi", "CBC", "GLPK", "CPLEX"];

  const importText = "Import model";
  const selectedSolverText = "Select Solver";
  const selectedYearText = "Select Year";
  const defaultSolver = "gurobi";
  const mainScenario = "Scenario 1";

  const [isSolverMenuOpen, setIsSolverMenuOpen] = useState(false);
  const [isYearMenuOpen, setIsYearMenuOpen] = useState([false]);

  const [selectedSolver, setSelectedSolver] = useState([defaultSolver]);
  const [selectedYear, setSelectedYear] = useState([selectedYearText]);
  const [buttonText, setButtonText] = useState([importText]);

  const [scenarios, setScenarios] = useState([mainScenario]);
  const [activeTabInput, setActiveTabInput] = useState(mainScenario);

  //-------------------------------HANDLERS---------------------------------------

  // Handle the change of user inputs
  const handleInputChange = (scenarioIndex, index, event) => {
    let value;
    if (isNaN(parseFloat(event.target.value))) {
      value = parseFloat(inputValuesList[scenarioIndex].batteryparams[index].placeholder);
    } else {
      // Convert to float first to perform numeric comparison
      value = parseFloat(event.target.value);
      value = Math.max(0, value);
    }

    const newInputValues = [...inputValuesList[scenarioIndex].batteryparams];
    newInputValues[index].value = value;

    let renewable_generation = inputValuesList[scenarioIndex].dataset.renewable_generation;

    if (index === 9) {
      renewable_generation = calculateRenewables(
        windSolarChecked,
        value,
        inputValuesList[scenarioIndex].dataset.wind_generation,
        inputValuesList[scenarioIndex].dataset.solar_generation,
        false
      );
    }

    const newInputValuesList = [...inputValuesList];
    newInputValuesList[scenarioIndex] = {
      ...inputValuesList[scenarioIndex],
      batteryparams: newInputValues,
      dataset: {
        ...inputValuesList[scenarioIndex].dataset,
        renewable_generation,
      },
    };
    setInputValuesList(newInputValuesList);
  };

  // Handle the click of the "Scrape data" button
  // Fetch data from GOPACS from backend
  const handleGOPACSclick = (scenarioIndex) => {
    const year = inputValuesList[scenarioIndex].YearDataset;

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

          const newInputValues = [...inputValuesList];
          newInputValues[scenarioIndex] = {
            ...inputValuesList[scenarioIndex],
            dataset: {
              ...inputValuesList[scenarioIndex].dataset,
              priceC: data.gopacs.Price,
              volumeC: data.gopacs.Volume,
            },
          };

          setInputValuesList(newInputValues);
        } else {
          console.error("GOPACS failed");
        }
      })
      .catch((error) => {
        console.error("Gopacs Error:", error);
      });
  };

  const handleENTSOEclick = (scenarioIndex) => {
    const year = inputValuesList[scenarioIndex].YearDataset;

    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("ENTSO-E scraping");
  };

  // Handle the change of the wind and solar checkboxes
  const windSolarCheckbox = (scenarioIndex, index) => (event) => {
    const newWindSolarChecked = [...windSolarChecked];
    newWindSolarChecked[scenarioIndex][index] = event.target.checked;
    setWindSolarChecked(newWindSolarChecked);

    const renewable_generation = calculateRenewables(
      newWindSolarChecked,
      getParamValue(scenarioIndex, 9),
      inputValuesList[scenarioIndex].dataset.wind_generation,
      inputValuesList[scenarioIndex].dataset.solar_generation
    );
    const newInputValuesList = [...inputValuesList];
    newInputValuesList[scenarioIndex] = {
      ...inputValuesList[scenarioIndex],
      dataset: {
        ...inputValuesList[scenarioIndex].dataset,
        renewable_generation,
      },
    };
    setInputValuesList(newInputValuesList);

    checkIfAllowedToSolve(newWindSolarChecked, isServerRunning, inputValuesList);
  };

  const calculateRenewables = (windSolarCheckedTemp, net_connection_temp, wind, solar) => {
    if (wind && solar && net_connection_temp && windSolarCheckedTemp) {
      // Sum of wind and solar generation with a cap at netConnection
      const renewable_generation = wind.map((value, index) => {
        // Make sure both values are floats
        let windValue = parseFloat(value);
        let solarValue = parseFloat(solar[index]);

        if (windSolarCheckedTemp[0] === false) {
          windValue = 0;
        }
        if (windSolarCheckedTemp[1] === false) {
          solarValue = 0;
        }

        // Perform the sum
        const sum = windValue + solarValue;

        const net_connection = parseFloat(net_connection_temp);

        // Apply the cap
        return sum > net_connection ? net_connection : sum;
      });

      return renewable_generation;
    } else {
      console.error("Error: not all data has been imported.");
      return null;
    }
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
      let allDatasetValuesFilled = false;
      //Loop over all elements in inputValuesList and check in every elements is all dataset values are not null
      inputValuesList.forEach((inputValues) => {
        allDatasetValuesFilled = Object.values(inputValues.dataset).every((value) => value !== null);
        if (!allDatasetValuesFilled) {
          return;
        }
      });

      if (allDatasetValuesFilled) {
        const startTime = Date.now();
        setIsSolving(2);
        setRunStatus("Waiting on server...");

        setFetchData(null);

        const payload = [];

        inputValuesList.forEach((inputValues, index) => {
          const formatPayloadForModel = () => {
            const batteryParameters = inputValues.batteryparams.reduce((acc, field, index) => {
              acc[index] = field.value ? parseFloat(field.value) : parseFloat(field.placeholder);
              return acc;
            }, []);

            return {
              ...inputValues.dataset,
              finalEntries: batteryParameters,
              bess_cvalue: parseFloat(inputValues.sliderValue),
              solver: solver,
              scenarios: scenarios[index],
              YearDataset: inputValues.YearDataset,
              windSolarChecked: JSON.stringify(windSolarChecked[index]),
            };
          };

          payload.push(new requestModel(formatPayloadForModel()));
        });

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

            resetAll();

            return response.json(); // Return the Promise here
          })
          .then((data) => {
            const sessionId = data.session_id;
            setSessionId(sessionId);
            console.log("Session ID:", sessionId.toString());

            const taskIds = data.task_ids;
            console.log("Task ID:", taskIds);

            let iterationCount = 0;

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

                    handleResults(Data);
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
                    console.log(`Task Status: pending, ${Data.run_status}`);

                    setRunStatus(Data.run_status);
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
        handleResults(taskData);
      }
    });
    setFetchData(null);
  };

  const handleYearClick = (scenarioIndex, index, option) => () => {
    const newSelectedYear = [...selectedYear];
    newSelectedYear[scenarioIndex] = option;
    setSelectedYear(newSelectedYear);

    const newIsYearMenuOpen = [...isYearMenuOpen];
    newIsYearMenuOpen[scenarioIndex] = false;
    setIsYearMenuOpen(newIsYearMenuOpen);

    const batteryParameters = inputValuesList[scenarioIndex].batteryparams.map((param, i) => {
      if (i === 5) {
        return { ...param, placeholder: kw_contract[index] };
      } else if (i === 6) {
        return { ...param, placeholder: kw_max[index] };
      } else if (i === 7) {
        return { ...param, placeholder: fixedcharge[index] };
      }
      return param; // Return unchanged for other params
    });

    const newInputValues = [...inputValuesList];
    newInputValues[scenarioIndex] = {
      ...inputValuesList[scenarioIndex],
      batteryparams: batteryParameters,
      YearDataset: option,
    };
    setInputValuesList(newInputValues);

    checkIfAllowedToSolve(windSolarChecked, isServerRunning, newInputValues);
  };

  //Get value from inputValues, else placeholder (check if text entered)
  const getParamValue = (scenarioIndex, index) => {
    // Check if index is out of range
    if (index < 0 || index >= inputValuesList[scenarioIndex].batteryparams.length) {
      return "Index out of range";
    }

    const param = inputValuesList[scenarioIndex].batteryparams[index];

    // Convert the value to float
    const floatValue = parseFloat(param.value);

    // Check if the value is a number and not NaN
    if (typeof floatValue === "number" && !isNaN(floatValue)) {
      return floatValue; // Return the float value
    } else {
      return param.placeholder; // Return an error string or you may choose to return some default float value
    }
  };

  const removeScenario = (scenarioId, index) => {
    if (scenarioId === mainScenario) {
      return;
    }

    const updatedScenarios = scenarios.filter((scenario) => scenario !== scenarioId);

    // Renaming scenarios
    updatedScenarios.forEach((scenario, index) => {
      scenario = `Scenario ${index + 1}`;
    });

    setScenarios(updatedScenarios);

    if (activeTabInput === scenarioId) {
      setActiveTabInput(updatedScenarios.length > 0 ? updatedScenarios[0] : "");
    }

    selectedYear.splice(index, 1);
    isYearMenuOpen.splice(index, 1);
    inputValuesList.splice(index, 1);
    isModelImported.splice(index, 1);
    windSolarChecked.splice(index, 1);
    buttonText.splice(index, 1);
  };

  // Function to add a new scenario.
  const addScenario = () => {
    const newScenarioId = `Scenario ${scenarios.length + 1}`;
    setScenarios([...scenarios, newScenarioId]);

    setSelectedYear([...selectedYear, selectedYearText]);
    setIsYearMenuOpen([...isYearMenuOpen, false]);
    setInputValuesList([...inputValuesList, inputValuesTemplate]);
    setIsModelImported([...isModelImported, false]);
    setWindSolarChecked([...windSolarChecked, [true, true]]);
    setButtonText([...buttonText, importText]);
  };

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="content-box small">
      <div className="box-content">
        <div className="tabs-container">
          {scenarios.map((scenario, index) => (
            <button
              key={index}
              className={`tabscenario ${activeTabInput === scenario ? "active" : ""}`}
              id={scenario}
              onClick={() => setActiveTabInput(scenario)}
            >
              {scenario}
            </button>
          ))}
          <button className="tabscenario" onClick={addScenario}>
            +
          </button>
        </div>

        {scenarios.map((scenario, scenarioIndex) =>
          activeTabInput === scenario ? (
            <div key={scenario} className="scenario-box">
              <div className="subtitle-label-wrapper">
                <label className="subtitle-label">{scenario}</label>
                {scenario !== mainScenario && (
                  <span className="remove-icon" onClick={() => removeScenario(scenario, scenarioIndex)}>
                    ✖
                  </span>
                )}
              </div>

              <div className="button-container extra-spacing">
                <label className="button-label">Year to solve</label>

                <div className="dropdown-menu">
                  <button
                    onClick={() => {
                      const newIsYearMenuOpen = [...isYearMenuOpen];
                      newIsYearMenuOpen[scenarioIndex] = !newIsYearMenuOpen[scenarioIndex];
                      setIsYearMenuOpen(newIsYearMenuOpen);
                    }}
                    className={`dropdown-button ${selectedYear[scenarioIndex] !== selectedYearText ? "" : "action-needed-button"}`}
                  >
                    {selectedYear[scenarioIndex]}
                  </button>

                  {isYearMenuOpen[scenarioIndex] && (
                    <div className="dropdown-options">
                      {yearOptions.map((option, index) => (
                        <div key={index + "  yeardropdown"} onClick={handleYearClick(scenarioIndex, index, option)} className="dropdown-option">
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {inputValuesList[scenarioIndex].batteryparams.map((field, index) => (
                <>
                  {index === 1 ? (
                    <div className="slider-container">
                      <label className="slider-label" htmlFor="bess-slider">
                        Bess ratio {inputValuesList[scenarioIndex].sliderValue} C
                      </label>
                      <input
                        type="range"
                        id="bess-slider"
                        name="bess-slider"
                        min="0.25"
                        max="2"
                        step="0.25"
                        value={inputValuesList[scenarioIndex].sliderValue}
                        onChange={(e) => {
                          const newInputValues = [...inputValuesList];
                          newInputValues[scenarioIndex] = {
                            ...inputValuesList[scenarioIndex],
                            sliderValue: e.target.value,
                          };
                          setInputValuesList(newInputValues);
                        }}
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
                      value={field.value}
                      onChange={(event) => handleInputChange(scenarioIndex, index, event)}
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
                        {inputValuesList[scenarioIndex].sliderValue && getParamValue(scenarioIndex, 1)
                          ? formatNumbers(parseFloat(getParamValue(scenarioIndex, 1)) / parseFloat(inputValuesList[scenarioIndex].sliderValue))
                          : null}
                      </strong>
                    </label>
                  ) : null}
                  {index === 8 ? <hr /> : null}
                </>
              ))}

              <ImportButton
                setInputValuesList={setInputValuesList}
                inputValuesList={inputValuesList}
                setIsModelImported={setIsModelImported}
                isModelImported={isModelImported}
                importText={importText}
                buttonText={buttonText}
                setButtonText={setButtonText}
                netConnection={getParamValue(scenarioIndex, 9)}
                calculateRenewables={calculateRenewables}
                windSolarChecked={windSolarChecked}
                scenarioIndex={scenarioIndex}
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
                    defaultChecked={windSolarChecked[scenarioIndex][0]}
                    onChange={windSolarCheckbox(scenarioIndex, 0)}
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
                    defaultChecked={windSolarChecked[scenarioIndex][1]}
                    onChange={windSolarCheckbox(scenarioIndex, 1)}
                  />
                </div>
              </div>

              <div className="button-container">
                <label className="button-label">ENTSO-E</label>
                <button className="button" onClick={() => handleENTSOEclick(scenarioIndex)}>
                  Imbalance data
                </button>
              </div>

              <div className="button-container">
                <label className="button-label">GOPACS</label>
                <button className="button" onClick={() => handleGOPACSclick(scenarioIndex)}>
                  Congestion data
                </button>
              </div>
            </div>
          ) : null
        )}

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
                      setSolver(option);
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
            <button className="save-button" onClick={handleSaveClick}>
              <img src="cablepooling/img/saveicon.png" alt="" />
            </button>
          )}
        </div>

        {runStatus != null && (
          <label className="info-label">
            Status: <strong>{runStatus}</strong>
          </label>
        )}
      </div>
    </div>
  );
}

export default InputBox;
