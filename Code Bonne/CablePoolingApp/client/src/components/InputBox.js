import React, { useState } from "react";
import requestModel from "../model/requestModel";
import { formatNumbers } from "../utils";
import ImportButton from "./ImportButton";

import "../styles/style_dropdown.css";

function InputBox({
  inputValuesList,
  setInputValuesList,
  isModelImported,
  setIsModelImported,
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
  resultSolver,
}) {
  //-------------------------------FUNCTIONS---------------------------------------

  //For voltage 110kV and 150kV, Tennet
  //TODO: Fetch automatically from some API?
  const yearOptions = [2022, 2023, 2024, 2025, 2026];
  const kw_contract = [13.62, 20.51, 37.94, 43.64, 50.18];
  const kw_max = [0.97, 1.46, 2.7, 3.11, 3.57];
  const vastrecht = [2760, 2760, 2760, 2760, 2760];
  const solverOptions = ["gurobi", "CBC", "GLPK", "CPLEX"];

  const importText = "Import data";
  const selectedSolverText = "Solver";
  const selectedYearText = "Year";
  const defaultSolver = "gurobi";
  const mainScenario = "Scenario 1";

  const [isSolverMenuOpen, setIsSolverMenuOpen] = useState(false);
  const [isYearTCMenuOpen, setIsYearTCMenuOpen] = useState([false]);
  const [isYearDataMenuOpen, setIsYearDataMenuOpen] = useState([false]);

  const [selectedSolver, setSelectedSolver] = useState([defaultSolver]);
  const [selectedYearTC, setSelectedYearTC] = useState([selectedYearText]);
  const [selectedYearData, setSelectedYearData] = useState([selectedYearText]);
  const [buttonText, setButtonText] = useState([importText]);

  const [scenarios, setScenarios] = useState([mainScenario]);
  const [activeTabInput, setActiveTabInput] = useState(mainScenario);

  //-------------------------------HANDLERS---------------------------------------

  // Handle the change of user inputs
  const handleInputChange = (scenarioIndex, index, event) => {
    const newInputValues = inputValuesList[scenarioIndex].batteryparams;
    let value;
    if (isNaN(parseFloat(event.target.value)) || parseFloat(event.target.value) === 0) {
      value = parseFloat(newInputValues[index].placeholder);
      newInputValues[index].placeholder = value;
      newInputValues[index].value = "";
    } else {
      // Convert to float first to perform numeric comparison
      value = parseFloat(event.target.value);
      value = Math.max(0, value); //cannot be negative
      newInputValues[index].value = value;
    }

    let renewable_generation = inputValuesList[scenarioIndex].dataset.renewable_generation;

    if (index === 9) {
      renewable_generation = calculateRenewables(
        inputValuesList[scenarioIndex].windSolarChecked,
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
  const handleGOPACSclick = (scenarioIndex, year) => {
    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("GOPACS fetching");

    fetch(`/cablepooling/fetch/${year}`)
      .then((response) => {
        if (response.status === 200) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            return response.json();
          } else {
            throw new Error("Server returned a non-JSON response.");
          }
        } else {
          throw new Error("Server is not reachable.");
        }
      })
      .then((data) => {
        if (data.state === "SUCCESS") {
          console.log("GOPACS data fetched");

          const newInputValues = [...inputValuesList];
          newInputValues[scenarioIndex] = {
            ...inputValuesList[scenarioIndex],
            dataset: {
              ...inputValuesList[scenarioIndex].dataset,
              price_c: data.gopacs.Price,
              volume_c: data.gopacs.Volume,
            },
          };

          setInputValuesList(newInputValues);

          console.log("newInputValues", newInputValues);
        } else {
          console.error("GOPACS failed");
        }
      })
      .catch((error) => {
        console.error("Gopacs Error:", error);
      });
  };

  const handleENTSOEclick = (scenarioIndex, year) => {
    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("ENTSO-E scraping");
  };

  // Handle the change of the wind and solar checkboxes
  const checkBox = (scenarioIndex, index, wind) => (event) => {
    const newInputValuesList = [...inputValuesList];
    let newWindSolarChecked = newInputValuesList[scenarioIndex].windSolarChecked;
    let newImbalanceCongestionChecked = newInputValuesList[scenarioIndex].imbalanceCongestionChecked;

    if (wind) {
      console.log("wind checked");
      newWindSolarChecked[index] = event.target.checked;

      const renewable_generation = calculateRenewables(
        newWindSolarChecked,
        getParamValue(scenarioIndex, 9),
        inputValuesList[scenarioIndex].dataset.wind_generation,
        inputValuesList[scenarioIndex].dataset.solar_generation
      );
      newInputValuesList[scenarioIndex] = {
        ...inputValuesList[scenarioIndex],
        dataset: {
          ...inputValuesList[scenarioIndex].dataset,
          renewable_generation,
        },
      };
    } else {
      newImbalanceCongestionChecked[index] = event.target.checked;

      let price_i_charge_new;
      let price_i_discharge_new;
      let price_c_new;
      let volume_c_new;

      const result = calculateMarkets(
        newImbalanceCongestionChecked,
        inputValuesList[scenarioIndex].dataset.price_i_charge,
        inputValuesList[scenarioIndex].dataset.price_i_discharge,
        inputValuesList[scenarioIndex].dataset.price_c,
        inputValuesList[scenarioIndex].dataset.volume_c
      );

      if (result === null) {
        return;
      }
      [price_i_charge_new, price_i_discharge_new, price_c_new, volume_c_new] = result;

      newInputValuesList[scenarioIndex] = {
        ...inputValuesList[scenarioIndex],
        dataset: {
          ...inputValuesList[scenarioIndex].dataset,
          price_i_charge: price_i_charge_new,
          price_i_discharge: price_i_discharge_new,
          price_c: price_c_new,
          volume_c: volume_c_new,
        },
        windSolarChecked: newWindSolarChecked,
        imbalanceCongestionChecked: newImbalanceCongestionChecked,
      };
    }

    setInputValuesList(newInputValuesList);

    checkIfAllowedToSolve(isServerRunning, newInputValuesList);
  };

  const calculateRenewables = (windSolarCheckedTemp, grid_connection_temp, wind, solar) => {
    if (wind && solar && grid_connection_temp && windSolarCheckedTemp) {
      // Sum of wind and solar generation with a cap at gridConnection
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

        const grid_connection = parseFloat(grid_connection_temp);

        // Apply the cap
        return sum > grid_connection ? grid_connection : sum;
      });

      return renewable_generation;
    } else {
      console.error("Error: not all data has been imported.");
      return null;
    }
  };

  const calculateMarkets = (imbalanceCongestionCheckedTemp, take, feed, price_c, volume_c) => {
    if (imbalanceCongestionCheckedTemp) {
      let price_i_charge_temp = take;
      let price_i_discharge_temp = feed;
      let price_c_temp = price_c;
      let volume_c_temp = volume_c;

      if (!imbalanceCongestionCheckedTemp[0] && price_i_charge_temp && price_i_discharge_temp) {
        //price i charge and price i discharge all become 0
        price_i_charge_temp = take.map((value) => 0);
        price_i_discharge_temp = feed.map((value) => 0);
        console.log("removing imbalance");
      }

      if (!imbalanceCongestionCheckedTemp[1] && price_c_temp && volume_c_temp) {
        //price c and volume c all become 0
        price_c_temp = price_c.map((value) => 0);
        volume_c_temp = volume_c.map((value) => 0);
        console.log("removing congestion");
      }

      return [price_i_charge_temp, price_i_discharge_temp, price_c_temp, volume_c_temp];
    } else {
      console.error("Error: imbalanceCongestionCheckedTemp");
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
    if (typeof isSolving === "string") {
      return isSolving;
    }
    switch (isSolving) {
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
    if (typeof isSolving === "string") {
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
              windSolarChecked: JSON.stringify(inputValues.windSolarChecked),
              imbalanceCongestionChecked: JSON.stringify(inputValues.imbalanceCongestionChecked),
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
                    console.log(`Total solving took ${timeTakenInMinutes} minutes.`);

                    clearInterval(interval);
                  } else if (Data.status === "SENT") {
                    console.log(`Task Status: Done`);
                    // Handle the result from the server here
                    console.log("Computation results: ", Data);

                    //get Index from position of Data.task_id in inputSolver
                    const index = solver.indexOf(Data.task_id);

                    const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places

                    //check if run_status is not null and iterable, else create array
                    let testRunStatus = runStatus;
                    if (!testRunStatus) {
                      testRunStatus = [];
                      setRunStatus(testRunStatus);
                    }

                    //FIXME:
                    testRunStatus[index] = `Model ${index} solved in ${timeTakenInMinutes} min.`;
                    setRunStatus(testRunStatus);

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
                    if (Data.run_status) {
                      console.log(Data.run_status);
                      setRunStatus(Data.run_status);
                    } else {
                      console.log("Waiting for run_statii...");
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
        setIsSolving("Not all data has been imported.");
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
      if (taskData /* && taskData.status && taskData.status === "SENT"*/) {
        handleResults(taskData);
      }
    });
    setFetchData(null);
  };

  const handleYearTCClick = (scenarioIndex, index, option) => () => {
    const newSelectedYear = [...selectedYearTC];
    newSelectedYear[scenarioIndex] = option;
    setSelectedYearTC(newSelectedYear);

    const newIsYearMenuOpen = [...isYearTCMenuOpen];
    newIsYearMenuOpen[scenarioIndex] = false;
    setIsYearTCMenuOpen(newIsYearMenuOpen);

    const batteryParameters = inputValuesList[scenarioIndex].batteryparams.map((param, i) => {
      if (i === 5) {
        return { ...param, placeholder: kw_contract[index] };
      } else if (i === 6) {
        return { ...param, placeholder: kw_max[index] };
      } else if (i === 7) {
        return { ...param, placeholder: vastrecht[index] };
      }
      return param; // Return unchanged for other params
    });

    const newInputValues = [...inputValuesList];
    newInputValues[scenarioIndex] = {
      ...inputValuesList[scenarioIndex],
      batteryparams: batteryParameters,
    };
    setInputValuesList(newInputValues);

    checkIfAllowedToSolve(isServerRunning, newInputValues);
  };

  const handleYearDataClick = (scenarioIndex, option) => () => {
    const newSelectedYearData = [...selectedYearData];
    newSelectedYearData[scenarioIndex] = option;
    setSelectedYearData(newSelectedYearData);

    const newIsYearDataMenuOpen = [...isYearDataMenuOpen];
    newIsYearDataMenuOpen[scenarioIndex] = false;
    setIsYearDataMenuOpen(newIsYearDataMenuOpen);

    //set YearDataset of inputValues
    const newInputValues = [...inputValuesList];
    newInputValues[scenarioIndex] = {
      ...inputValuesList[scenarioIndex],
      YearDataset: option,
    };
    setInputValuesList(newInputValues);

    handleENTSOEclick(scenarioIndex, option);
    handleGOPACSclick(scenarioIndex, option);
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
    if (scenarios.length <= 1) {
      return;
    }

    const updatedScenarios = scenarios.filter((scenario) => scenario !== scenarioId);

    // Renaming scenarios
    for (let i = 0; i < updatedScenarios.length; i++) {
      updatedScenarios[i] = `Scenario ${i + 1}`;
    }

    setScenarios(updatedScenarios);

    if (activeTabInput === scenarioId) {
      setActiveTabInput(updatedScenarios.length > 0 ? updatedScenarios[0] : "");
    }

    selectedYearTC.splice(index, 1);
    selectedYearData.splice(index, 1);
    isYearTCMenuOpen.splice(index, 1);
    isYearDataMenuOpen.splice(index, 1);
    inputValuesList.splice(index, 1);
    isModelImported.splice(index, 1);
    buttonText.splice(index, 1);
    scenarios.splice(index, 1);
  };

  // Function to add a new scenario.
  const addScenario = () => {
    const newScenarioId = `Scenario ${scenarios.length + 1}`;
    setScenarios([...scenarios, newScenarioId]);

    //set focus on newly added tab scenario
    setActiveTabInput(newScenarioId);

    // Use deep copy for complex structures like objects and arrays
    const newSelectedYearTC = JSON.parse(JSON.stringify(selectedYearTC[selectedYearTC.length - 1]));
    const newSelectedYearData = JSON.parse(JSON.stringify(selectedYearData[selectedYearData.length - 1]));
    const newInputValues = JSON.parse(JSON.stringify(inputValuesList[inputValuesList.length - 1]));
    const newIsModelImported = JSON.parse(JSON.stringify(isModelImported[isModelImported.length - 1]));
    const newButtonText = JSON.parse(JSON.stringify(buttonText[buttonText.length - 1]));

    // Primitive values can be directly added
    const newIsYearTCMenuOpen = false;
    const newIsYearDataMenuOpen = false;

    setSelectedYearTC([...selectedYearTC, newSelectedYearTC]);
    setSelectedYearData([...selectedYearData, newSelectedYearData]);
    setIsYearTCMenuOpen([...isYearTCMenuOpen, newIsYearTCMenuOpen]);
    setIsYearDataMenuOpen([...isYearDataMenuOpen, newIsYearDataMenuOpen]);
    setInputValuesList([...inputValuesList, newInputValues]);
    setIsModelImported([...isModelImported, newIsModelImported]);
    setButtonText([...buttonText, newButtonText]);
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
            <div key={scenario} className="scenario-box-color">
              <div className="subtitle-label-wrapper">
                <label className="subtitle-label">{scenario}</label>
                {scenarios.length >= 2 && (
                  <span className="remove-icon" onClick={() => removeScenario(scenario, scenarioIndex)}>
                    ✖
                  </span>
                )}
              </div>

              {inputValuesList[scenarioIndex].batteryparams.map((field, index) => (
                <div key={`field-${index}`}>
                  {index === 2 ? (
                    <>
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

                      <label className="table-label extra-spacing">
                        Maximal State of Charge (MWh):{" "}
                        <strong>
                          {inputValuesList[scenarioIndex].sliderValue && getParamValue(scenarioIndex, 1)
                            ? formatNumbers(parseFloat(getParamValue(scenarioIndex, 1)) / parseFloat(inputValuesList[scenarioIndex].sliderValue))
                            : null}
                        </strong>
                      </label>
                    </>
                  ) : null}

                  {index !== 9 ? (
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
                  ) : null}

                  {index === 4 ? (
                    <div className="button-container">
                      <label className="button-label">Transport costs</label>

                      <div className="dropdown-menu">
                        <button
                          onClick={() => {
                            const newIsYearMenuOpen = [...isYearTCMenuOpen];
                            newIsYearMenuOpen[scenarioIndex] = !newIsYearMenuOpen[scenarioIndex];
                            setIsYearTCMenuOpen(newIsYearMenuOpen);
                          }}
                          className={`dropdown-button ${selectedYearTC[scenarioIndex] !== selectedYearText ? "" : "action-needed-button"}`}
                        >
                          {selectedYearTC[scenarioIndex]}
                        </button>

                        {isYearTCMenuOpen[scenarioIndex] && (
                          <div className="dropdown-options">
                            {yearOptions.map((option, index) => (
                              <div
                                key={index + "  yeardropdown"}
                                onClick={handleYearTCClick(scenarioIndex, index, option)}
                                className="dropdown-option"
                              >
                                {option}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}

              <hr />

              <div className="button-container">
                <label className="button-label">Year</label>

                <div className="dropdown-menu">
                  <button
                    onClick={() => {
                      const newIsYearMenuOpen = [...isYearDataMenuOpen];
                      newIsYearMenuOpen[scenarioIndex] = !newIsYearMenuOpen[scenarioIndex];
                      setIsYearDataMenuOpen(newIsYearMenuOpen);
                    }}
                    className={`dropdown-button ${selectedYearData[scenarioIndex] !== selectedYearText ? "" : "action-needed-button"}`}
                  >
                    {selectedYearData[scenarioIndex]}
                  </button>

                  {isYearDataMenuOpen[scenarioIndex] && (
                    <div className="dropdown-options">
                      {yearOptions.map((option, index) => (
                        <div key={index + "  yeardropdown"} onClick={handleYearDataClick(scenarioIndex, option)} className="dropdown-option">
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <ImportButton
                setInputValuesList={setInputValuesList}
                inputValuesList={inputValuesList}
                setIsModelImported={setIsModelImported}
                isModelImported={isModelImported}
                importText={importText}
                buttonText={buttonText}
                setButtonText={setButtonText}
                gridConnection={getParamValue(scenarioIndex, 9)}
                calculateRenewables={calculateRenewables}
                scenarioIndex={scenarioIndex}
                calculateMarkets={calculateMarkets}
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
                    defaultChecked={inputValuesList[scenarioIndex].windSolarChecked[0]}
                    onChange={checkBox(scenarioIndex, 0, true)}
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
                    defaultChecked={inputValuesList[scenarioIndex].windSolarChecked[1]}
                    onChange={checkBox(scenarioIndex, 1, true)}
                  />
                </div>
              </div>

              <div className={`field-container`}>
                <label className="label_input">{inputValuesList[scenarioIndex].batteryparams[9].label}</label>
                <input
                  className="entry_input_field"
                  type="number"
                  id={`input9`}
                  placeholder={inputValuesList[scenarioIndex].batteryparams[9].placeholder}
                  value={inputValuesList[scenarioIndex].batteryparams[9].value}
                  onChange={(event) => handleInputChange(scenarioIndex, 9, event)}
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

              <div className="button-container">
                <div className={`label-checkbox-wrapper ${!inputValuesList[scenarioIndex].imbalanceCongestionChecked[0] ? "disabled" : ""}`}>
                  <label className="button-label">Imbalance</label>
                  <div className="checkbox-container">
                    <input
                      type="checkbox"
                      id="customCheckboxWind"
                      className="styled-checkbox"
                      disabled={false}
                      defaultChecked={inputValuesList[scenarioIndex].imbalanceCongestionChecked[0]}
                      onChange={checkBox(scenarioIndex, 0, false)}
                    />
                  </div>
                </div>
                <button
                  className={`button ${
                    inputValuesList[scenarioIndex].dataset.price_i_charge && inputValuesList[scenarioIndex].dataset.price_i_discharge
                      ? ""
                      : "action-needed-button"
                  }`}
                  disabled={inputValuesList[scenarioIndex].YearDataset === null || !isServerRunning}
                  onClick={() => handleENTSOEclick(scenarioIndex, inputValuesList[scenarioIndex].YearDataset)}
                >
                  Import ENTSO-E
                </button>
              </div>

              <div className="button-container">
                <div className="label-checkbox-wrapper">
                  <label className="button-label">Congestion</label>
                  <div className="checkbox-container">
                    <input
                      type="checkbox"
                      id="customCheckboxSolar"
                      className="styled-checkbox"
                      disabled={false}
                      defaultChecked={inputValuesList[scenarioIndex].imbalanceCongestionChecked[1]}
                      onChange={checkBox(scenarioIndex, 1, false)}
                    />
                  </div>
                </div>
                <button
                  className={`button ${
                    inputValuesList[scenarioIndex].dataset.price_c && inputValuesList[scenarioIndex].dataset.volume_c ? "" : "action-needed-button"
                  }`}
                  disabled={inputValuesList[scenarioIndex].YearDataset === null || !isServerRunning}
                  onClick={() => handleGOPACSclick(scenarioIndex, inputValuesList[scenarioIndex].YearDataset)}
                >
                  Fetch GOPACS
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
              className={`dropdown-button solver-padding ${selectedSolver !== selectedSolverText ? "" : "action-needed-button"}`}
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

          <button
            className={`button ${getButtonClassName(isSolving)}`}
            style={{ flex: 8 }}
            onClick={handleSolveClick}
            disabled={typeof isSolving === "string"}
          >
            {getButtonText(isSolving)}
          </button>

          {resultSolver && Object.keys(resultSolver).length > 0 && (
            <button className="save-button" onClick={handleSaveClick}>
              <img src="cablepooling/img/saveicon.png" alt="" />
            </button>
          )}
        </div>

        {Array.isArray(runStatus) && runStatus.length > 0
          ? runStatus.map((status, index) => (
              <div key={index}>
                <label className="info-label">
                  Task {index}: <strong>{status}</strong>
                </label>
              </div>
            ))
          : null}
      </div>
    </div>
  );
}

export default InputBox;
