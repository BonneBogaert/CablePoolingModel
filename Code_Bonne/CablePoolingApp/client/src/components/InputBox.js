import React, { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import States from "../States";
import requestModel from "../model/requestModel";
import { cleanAndExtractData, convertToNull, formatNumbers, getButtonClassName, getButtonText, getDataSize, handleImportClick } from "../utils";

import { localization } from "../localization/localization";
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
  setActiveTaskID,
  setInputSolver,
  setIsServerRunning,
}) {
  //-------------------------------FUNCTIONS---------------------------------------

  //For voltage 110kV and 150kV, Tennet
  //TODO: sheet in backend
  const yearOptions = ['TenneT HS 2021', 'TenneT HS 2022', 'TenneT HS 2023', 'TenneT HS 2024', 'TenneT HS 2024 TDTR', 'TenneT HS 2025', 'TenneT HS 2025 TDTR', 'TenneT HS 2026', 'TenneT HS 2026 TDTR',
    'Stedin TS 2025', 'Enexis MS-D 2025', 'Liander MS 2025', 'Enexis TS 2025', 'Stedin MS-D 2025', 'Liander TS/MS 2025', 'Enexis HS/MS 2025', 'Grid charge impossible'];
  const yearMarketOptions = [2019, 2020, 2021, 2022, 2023, 2024];

  const kw_contract_week = [12.38, 13.62, 20.51, 36.76, 0, 36.73, 0, 35.30, 0, 18.77, 29.28, 26.68, 15.69, 24.3, 22.80, 21.05, 1e6];
  const kw_max_week = [0.84, 0.97, 1.46, 2.64, 2.64, 2.95, 2.94, 2.54, 2.54, 1.4365, 3.71, 3.46, 1.27, 3.1, 2.0462, 1.55, 1e6];
  const kw_contract_month = [24.8, 27.24, 41.04, 73.52, 0, 73.46, 0, 70.61, 0, 37.54, 29.28, 26.68, 31.37, 24.3, 45.60, 42.10, 1e6];
  const kw_max_month = [2.42, 2.79, 4.21, 7.62, 7.62, 8.52, 8.5, 7.32, 7.32, 4.15, 3.71, 3.46, 3.67, 3.1, 5.94, 4.48, 1e6];
  const vastrecht = [2760, 2760, 2760, 2760, 2760, 2760, 2760, 2760, 2760, 2760, 441, 441, 2760, 441, 2760, 2760, 2760];
  const tckWh_cost = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.025, 0.0220, 0, 0.0198, 0, 0, 0]

  const allowedBessRatios = [0.125, 0.15, 0.1875, 0.25, 0.33, 0.5, 0.6, 0.75, 1, 1.25, 1.5, 1.75, 2];

  const solverOptions = [localization.defaultsolver, localization.secondSolver];

  const selectedSolverText = localization.selectedSolverText;
  const selectedYearText = localization.year;

  const [isSolverMenuOpen, setIsSolverMenuOpen] = useState(false);
  const [isYearTCMenuOpen, setIsYearTCMenuOpen] = useState([false]);
  const [isYearDataMenuOpen, setIsYearDataMenuOpen] = useState([false]);

  const [selectedSolver, setSelectedSolver] = useState([localization.secondSolver]);
  const [selectedYearTC, setSelectedYearTC] = useState([selectedYearText]);
  const [selectedYearData, setSelectedYearData] = useState([selectedYearText]);
  const [buttonText, setButtonText] = useState([localization.importText]);

  const [labelScenarios, setLabelScenarios] = useState([localization.mainScenario]);
  const [activeTabInput, setActiveTabInput] = useState(localization.mainScenario);

  const containerRef = useRef(null);

  //-------------------------------HANDLERS---------------------------------------
  const changeInputValues = (scenarioIndex, changes, canbeNull = null) => {
    // Make a copy of the inputValuesList
    const newInputValuesList = [...inputValuesList];

    // Get the scenario object at the specified index
    const scenario = newInputValuesList[scenarioIndex];

    // Apply the changes to the scenario object
    if (changes.dataset) {
      // If 'dataset' changes are specified, update the nested properties
      for (const key in changes.dataset) {
        // Only update the property if the new value is not null
        if (changes.dataset[key] !== null || canbeNull) {
          scenario.dataset[key] = changes.dataset[key];
        }
      }
      delete changes.dataset; // Remove 'dataset' from the changes object
    }

    // Apply any remaining changes to the scenario object
    for (const key in changes) {
      // Only update the property if the new value is not null
      if (changes[key] !== null) {
        scenario[key] = changes[key];
      }
    }

    console.log("newInputValuesList", newInputValuesList);

    // Update the state with the modified inputValuesList
    setInputValuesList(newInputValuesList);

    checkIfAllowedToSolve(isServerRunning, newInputValuesList, solver);
  };

  // Handle the change of user inputs
  const handleInputChange = (scenarioIndex, index, event) => {
    const newInputValues = [...inputValuesList[scenarioIndex].batteryparams];
    let value;

    if (isNaN(parseFloat(event.target.value)) || parseFloat(event.target.value) === 0) {
      value = parseFloat(newInputValues[index].placeholder);
      newInputValues[index].placeholder = value;
      newInputValues[index].value = "";
    } else {
      // Convert to float first to perform numeric comparison
      value = parseFloat(event.target.value);
      value = Math.max(0, value); // Cannot be negative
      newInputValues[index].value = value;
    }

    let renewable_generation;

    if (index === 9) {
      renewable_generation = calculateRenewables(
        inputValuesList[scenarioIndex].windSolarChecked,
        value,
        inputValuesList[scenarioIndex].dataset.wind_generation,
        inputValuesList[scenarioIndex].dataset.solar_generation,
        false
      );
    } else {
      renewable_generation = inputValuesList[scenarioIndex].dataset.renewable_generation;
    }

    // Define changes to be made using changeInputValues
    const changes = {
      batteryparams: newInputValues,
      dataset: {
        renewable_generation,
      },
    };

    // Use changeInputValues to apply the changes
    changeInputValues(scenarioIndex, changes);
  };

  /*function updateResults(
    price_i_take_new,
    price_i_feed_new,
    price_c_new,
    volume_c_new,
    solar_generation_new,
    wind_generation_new,
    renewable_generation_new,
    imbalanceCongestionChecked_new,
    windSolarChecked_new,
    scenarioIndex
  ) {
    const newTaskID = "preview_" + scenarioIndex.toString();
    setActiveTaskID(newTaskID);
    setDataset({
      [newTaskID]: {
        price_i_take: price_i_take_new !== null ? price_i_take_new : inputValuesList[scenarioIndex].dataset.price_i_take,
        price_i_feed: price_i_feed_new !== null ? price_i_feed_new : inputValuesList[scenarioIndex].dataset.price_i_feed,
        price_c: price_c_new !== null ? price_c_new : inputValuesList[scenarioIndex].dataset.price_c,
        volume_c: volume_c_new !== null ? volume_c_new : inputValuesList[scenarioIndex].dataset.volume_c,
        solar_generation: solar_generation_new !== null ? solar_generation_new : inputValuesList[scenarioIndex].dataset.solar_generation,
        wind_generation: wind_generation_new !== null ? wind_generation_new : inputValuesList[scenarioIndex].dataset.wind_generation,
        renewable_generation:
          renewable_generation_new !== null ? renewable_generation_new : inputValuesList[scenarioIndex].dataset.renewable_generation,
      },
    });
    setInputSolver({
      [newTaskID]: {
        imbalanceCongestionChecked:
          imbalanceCongestionChecked_new !== null ? imbalanceCongestionChecked_new : inputValuesList[scenarioIndex].imbalanceCongestionChecked,
        windSolarChecked: windSolarChecked_new !== null ? windSolarChecked_new : inputValuesList[scenarioIndex].windSolarChecked,
      },
    });
  }*/

  // Handle the click of the "Scrape data" button
  // Fetch data from GOPACS from backend
  const handleGOPACSclick = (scenarioIndex, year) => {
    if (year === null) {
      console.error("Error: no year selected");
      return;
    }

    console.log("GOPACS fetching for", year);

    fetch(`/cablepooling/fetch/congestion/${year}`)
      .then((response) => {
        if (response.status === 200) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            setIsServerRunning(true);
            return response.json();
          } else if (response.status === 500) {
            throw new Error(localization.serverStatus0);
          } else {
            setIsServerRunning(false);
            throw new Error(localization.serverStatus4);
          }
        } else {
          throw new Error(localization.serverStatus1);
        }
      })
      .then((data) => {
        if (data.state === States.SUCCESS) {
          console.log("GOPACS data fetched");

          if (data.congestion.Price_C.length !== data.congestion.Volume_C.length) {
            throw new Error(localization.serverStatus5);
          }

          //check if both are not null
          if (
            data.congestion.Price_C === null ||
            data.congestion.Volume_C === null ||
            data.congestion.Price_C.length === 0 ||
            data.congestion.Volume_C.length === 0 ||
            data.congestion.Price_C === undefined ||
            data.congestion.Volume_C === undefined
          ) {
            throw new Error(localization.serverStatus6);
          }

          const timestepsList = Array.from({ length: data.congestion.Price_C.length }, (_, index) => index.toString());

          const weeklyIntervalsData = [];
          const quartersInWeek = 672;
          for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
            weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
          }

          changeInputValues(scenarioIndex, {
            dataset: {
              timesteps: timestepsList,
              price_c: data.congestion.Price_C.map(convertToNull),
              volume_c: data.congestion.Volume_C.map(convertToNull),
              weekly_intervals_int: weeklyIntervalsData,
            },
          });

          //updateResults(null, null, data.congestion.Price, data.congestion.Volume, null, null, null, null, null, scenarioIndex);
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

    console.log("ENTSO-E fetching for ", year);

    fetch(`/cablepooling/fetch/imbalance/${year}`)
      .then((response) => {
        if (response.status === 200) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            setIsServerRunning(true);
            return response.json();
          } else {
            throw new Error(localization.serverStatus4);
          }
        } else if (response.status === 500) {
          setIsServerRunning(false);
          throw new Error(localization.serverStatus0);
        } else {
          setIsServerRunning(false);
          throw new Error(localization.serverStatus1);
        }
      })
      .then((data) => {
        if (data.state === States.SUCCESS) {
          console.log("Imbalance data fetched");

          if (data.imbalance.Take.length !== data.imbalance.Feed.length) {
            throw new Error(localization.serverStatus5);
          }

          //check if both are not null
          if (
            data.imbalance.Take === null ||
            data.imbalance.Feed === null ||
            data.imbalance.Time === null ||
            data.imbalance.Take.length === 0 ||
            data.imbalance.Feed.length === 0 ||
            data.imbalance.Time.length === 0 ||
            data.imbalance.Take === undefined ||
            data.imbalance.Feed === undefined ||
            data.imbalance.Time === undefined
          ) {
            throw new Error(localization.serverStatus6);
          }

          const timestepsList = Array.from({ length: data.imbalance.Take.length }, (_, index) => index.toString());

          const weeklyIntervalsData = [];
          const quartersInWeek = 672;
          for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
            weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
          }

          changeInputValues(scenarioIndex, {
            dataset: {
              timesteps: timestepsList,
              price_i_take: data.imbalance.Take.map(convertToNull),
              price_i_feed: data.imbalance.Feed.map(convertToNull),
              time_series: data.imbalance.Time.map(convertToNull),
              weekly_intervals_int: weeklyIntervalsData,
            },
          },console.log(data.imbalance.Time));

          //updateResults(data.imbalance.Take, data.imbalance.Feed, null, null, null, null, null, null, null, scenarioIndex);
        } else {
          console.error("Imbalance failed");
        }
      })
      .catch((error) => {
        console.error("Imbalance Error:", error);
      });
  };

  // Handle the change of the wind and solar checkboxes
  const checkBox = (scenarioIndex, index, wind) => (event) => {
    const newInputValuesList = [...inputValuesList];
    let changes = {};

    if (wind) {
      let newWindSolarChecked = newInputValuesList[scenarioIndex].windSolarChecked;
      newWindSolarChecked[index] = event.target.checked;

      //updateResults(null, null, null, null, null, null, null, null, event.target.checked, scenarioIndex);

      const renewable_generation = calculateRenewables(
        newWindSolarChecked,
        getParamValue(scenarioIndex, 9),
        inputValuesList[scenarioIndex].dataset.wind_generation,
        inputValuesList[scenarioIndex].dataset.solar_generation
      );

      changes = {
        dataset: {
          renewable_generation,
        },
        windSolarChecked: newWindSolarChecked,
      };
    } else {
      let newImbalanceCongestionChecked = newInputValuesList[scenarioIndex].imbalanceCongestionChecked;
      newImbalanceCongestionChecked[index] = event.target.checked;

      //updateResults(null, null, null, null, null, null, null, event.target.checked, null, scenarioIndex);

      let price_i_take_new;
      let price_i_feed_new;
      let time_series_new;
      let price_c_new;
      let volume_c_new;

      const result = calculateMarkets(
        newImbalanceCongestionChecked,
        inputValuesList[scenarioIndex].dataset.price_i_take,
        inputValuesList[scenarioIndex].dataset.price_i_feed,
        inputValuesList[scenarioIndex].dataset.time_series,
        inputValuesList[scenarioIndex].dataset.price_c,
        inputValuesList[scenarioIndex].dataset.volume_c
      );

      if (result === null) {
        return;
      }
      [price_i_take_new, price_i_feed_new, time_series_new, price_c_new, volume_c_new] = result;

      changes = {
        dataset: {
          price_i_take: price_i_take_new,
          price_i_feed: price_i_feed_new,
          time_series: time_series_new,
          price_c: price_c_new,
          volume_c: volume_c_new,
        },
        imbalanceCongestionChecked: newImbalanceCongestionChecked,
      };
    }

    changeInputValues(scenarioIndex, changes);
  };

  const calculateRenewables = (windSolarCheckedTemp, grid_connection_temp, wind, solar) => {
    if (grid_connection_temp && windSolarCheckedTemp) {
      if (wind && !solar) {
        return wind.map((value) => {
          // Make sure both values are floats
          let windValue = parseFloat(value);

          if (windSolarCheckedTemp[0] === false) {
            return null;
          }

          // Perform the sum
          const grid_connection = parseFloat(grid_connection_temp);

          // Apply the cap
          return windValue > grid_connection ? grid_connection : windValue;
        });
      } else if (!wind && solar) {
        return solar.map((value) => {
          // Make sure both values are floats
          let solarValue = parseFloat(value);

          if (windSolarCheckedTemp[1] === false) {
            return null;
          }

          // Perform the sum
          const grid_connection = parseFloat(grid_connection_temp);

          // Apply the cap
          return solarValue > grid_connection ? grid_connection : solarValue;
        });
      } else if (wind && solar) {
        // Sum of wind and solar generation with a cap at gridConnection
        return wind.map((value, index) => {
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
      }
    }

    console.error("Error: not all data has been imported.");
    return null;
  };

  const calculateMarkets = (imbalanceCongestionCheckedTemp, take, feed, time_s, price_c, volume_c) => {
    if (imbalanceCongestionCheckedTemp) {
      let price_i_take_temp = take;
      let price_i_feed_temp = feed;
      let time_series_temp = time_s;
      let price_c_temp = price_c;
      let volume_c_temp = volume_c;

      if (!imbalanceCongestionCheckedTemp[0] && price_i_take_temp && price_i_feed_temp) {
        //price i charge and price i discharge all become 0
        price_i_take_temp = take.map((value) => 0);
        price_i_feed_temp = feed.map((value) => 0);
      }

      if (!imbalanceCongestionCheckedTemp[1] && price_c_temp && volume_c_temp) {
        //price c and volume c all become 0
        price_c_temp = price_c.map((value) => 0);
        volume_c_temp = volume_c.map((value) => 0);
      }

      return [price_i_take_temp, price_i_feed_temp, time_series_temp, price_c_temp, volume_c_temp];
    } else {
      console.error("Error: imbalanceCongestionCheckedTemp");
      return null;
    }
  };

  // Handle the click of the "Solve" button
  const handleSolveClick = () => {
    let interval;
    if (typeof isSolving === "string") {
      //If solve is clicked when it is not allowed, normally impossible
      console.error(localization.solveStatus6);
    } else if (isSolving === 1 || isSolving === 4 || isSolving === 3) {
      const startTime = Date.now();
      setIsSolving(2);
      //setRunStatus("Waiting on server...");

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
            bess_ratio: parseFloat(inputValues.bess_ratio),
            transportCostType: inputValues.transportCostType,
            fixedkWcontract: inputValues.fixedkWcontract,
            kWmaxweighted: inputValues.kWmaxweighted,
            // tckWh_cost: inputValues.tckWh_cost,
            kWfixedvalue: parseFloat(inputValues.kWfixedvalue),
            solver: solver,
            label_scenario: labelScenarios[index],
            YearDataset: inputValues.YearDataset,
            windSolarChecked: JSON.stringify(inputValues.windSolarChecked),
            imbalanceCongestionChecked: JSON.stringify(inputValues.imbalanceCongestionChecked),
          };
        };

        payload.push(new requestModel(formatPayloadForModel()));
      });

      console.log("RequestModel payload: ", payload);

      console.log("Payload size: ", getDataSize(payload));

      fetch("/cablepooling/compute_model", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })
        .then((response) => {
          console.log("response", response);
          if (response.status === 500) {
            throw new Error(localization.serverStatus0);
          } else if (response.status === 404) {
            setIsServerRunning(false);
            throw new Error(localization.serverStatus7);
          }
          //TODO:more codes

          setIsServerRunning(true);
          return response.json(); // Return the Promise here
        })
        .then((data) => {
          const sessionId = data.session_id;
          setSessionId(sessionId);
          console.log("Session ID:", sessionId.toString());

          const taskIds = data.task_ids;
          console.log("Task ID:", taskIds);

          let iterationCount = 0;
          let previewRemoved = false;

          const pollStatus = () => {
            fetch(`/cablepooling/compute_status/${sessionId}`)
              .then((response) => {
                if (response.status === 404) {
                  console.log("Session not found. Stopping polling.");
                  setIsServerRunning(false);
                  clearInterval(interval); // Stop polling
                  return Promise.reject(localization.serverStatus7);
                } else if (response.status === 500) {
                  console.log("Server error. Stopping polling.");
                  clearInterval(interval); // Stop polling
                  setIsServerRunning(false);
                  return Promise.reject(localization.serverStatus0);
                }
                setIsServerRunning(true);
                return response.json();
              })
              .then((Data) => {
                if (Data.status === States.COMPLETED) {
                  console.log(`Session Status: completed`);

                  setIsSolving(3);
                  const timeTakenInMinutes = ((Date.now() - startTime) / 60000).toFixed(2); // Fixed to 2 decimal places
                  console.log(`Total solving took ${timeTakenInMinutes} minutes.`);

                  //check if run_status is not null and iterable, else create array
                  let testRunStatus = runStatus;
                  if (!testRunStatus) {
                    testRunStatus = [];
                    setRunStatus(testRunStatus);
                  }

                  testRunStatus[0] = `${localization.solvedIn}${timeTakenInMinutes} min.`;
                  setRunStatus(testRunStatus);

                  clearInterval(interval);
                } else if (Data.status === States.SENT) {
                  if (!previewRemoved) {
                    //remove preview
                    previewRemoved = true;
                    resetAll();
                  }
                  console.log(`Task Status: Done`);
                  // Handle the result from the server here
                  console.log("Computation results: ", Data);

                  handleResults(Data);
                } else if (Data.status === States.FAILURE) {
                  //not used
                  console.error("Error: Computation failed.");
                  setIsSolving(4);

                  clearInterval(interval);
                } else if (Data.status === States.STOPPED) {
                  //not used
                  console.log("Computation stopped");
                  setRunStatus(localization.runStatus0);
                  setIsSolving(1);

                  clearInterval(interval);
                } else if (Data.status === States.PENDING) {
                  if (Data.run_status) {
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
    } else if (isSolving === 2) {
      // If cancelling the solve
      setIsSolving(5);

      //cancelling back end, waiting for cancel
      fetch(`/cablepooling/compute_model/stop/${sessionId}`).then((response) => {
        console.log("response", response);
        clearInterval(interval);

        setIsSolving(1);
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
        if (inputValuesList[scenarioIndex].transportCostType === 'week') {
          return { ...param, placeholder: kw_contract_week[index] };
        }
        if (inputValuesList[scenarioIndex].transportCostType === 'month') {
          return { ...param, placeholder: kw_contract_month[index] };
        }
      } else if (i === 6) {
        if (inputValuesList[scenarioIndex].transportCostType === 'week') {
          return { ...param, placeholder: kw_max_week[index] };
        }
        if (inputValuesList[scenarioIndex].transportCostType === 'month') {
          return { ...param, placeholder: kw_max_month[index] };
        }
      } else if (i === 7) {
        return { ...param, placeholder: vastrecht[index] };
      } else if (i === 10) {
        return { ...param, placeholder: tckWh_cost[index] };
      }
      return param; // Return unchanged for other params
    });

    changeInputValues(scenarioIndex, { batteryparams: batteryParameters });
  };

  const handleYearDataClick = (scenarioIndex, option) => () => {
    const newSelectedYearData = [...selectedYearData];
    newSelectedYearData[scenarioIndex] = option;
    setSelectedYearData(newSelectedYearData);

    const newIsYearDataMenuOpen = [...isYearDataMenuOpen];
    newIsYearDataMenuOpen[scenarioIndex] = false;
    setIsYearDataMenuOpen(newIsYearDataMenuOpen);

    changeInputValues(
      scenarioIndex,
      {
        YearDataset: option,
        dataset: {
          price_i_take: null,
          price_i_feed: null,
          time_series: null,
          price_c: null,
          volume_c: null,
        },
      },
      true
    );

    if (inputValuesList[scenarioIndex].imbalanceCongestionChecked[0]) {
      handleENTSOEclick(scenarioIndex, option);
    }
    if (inputValuesList[scenarioIndex].imbalanceCongestionChecked[1]) {
      handleGOPACSclick(scenarioIndex, option);
    }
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
    if (labelScenarios.length <= 1) {
      return;
    }

    const updatedScenarios = labelScenarios.filter((scenario) => scenario !== scenarioId);

    // Renaming scenarios
    for (let i = 0; i < updatedScenarios.length; i++) {
      updatedScenarios[i] = `Scenario ${i + 1}`;
    }

    setLabelScenarios(updatedScenarios);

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
    labelScenarios.splice(index, 1);
  };

  // Function to add a new scenario.
  const addScenario = () => {
    const newScenarioId = `Scenario ${labelScenarios.length + 1}`;
    setLabelScenarios([...labelScenarios, newScenarioId]);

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

  const handleFileChange = async (scenarioIndex, event) => {
    const file = event.target.files[0];
    console.log("Choosing file");

    inputValuesList[scenarioIndex].windSolarChecked = [false, false];

    // If no file is selected, return immediately
    if (!file) return;

    const newbuttonText = [...buttonText];
    newbuttonText[scenarioIndex] = localization.importButtonText1;

    try {
      //TODO CSV
      const reader = new FileReader();
      try {
        await new Promise((resolve, reject) => {
          reader.onload = (event) => {
            const data = event.target.result;

            let workbook;
            let worksheet;
            let jsonData;

            if (file.name.endsWith(".xlsx")) {
              workbook = XLSX.read(data, { type: "binary" });
              worksheet = workbook.Sheets[workbook.SheetNames[0]];
              jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: false });
            } else {
              throw new Error(localization.importError);
            }

            const timestepsList = Object.keys(jsonData);

            const price_i_take = cleanAndExtractData(jsonData, localization.importName1);
            const price_i_feed = cleanAndExtractData(jsonData, localization.importName2);
            const price_c = cleanAndExtractData(jsonData, localization.importName3);
            const volume_c = cleanAndExtractData(jsonData, localization.importName4);
            const solar_generation = cleanAndExtractData(jsonData, localization.importName5);
            const wind_generation = cleanAndExtractData(jsonData, localization.importName6);
            const time_series = cleanAndExtractData(jsonData, localization.importName7);

            const weeklyIntervalsData = [];
            const quartersInWeek = 672;
            for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
              weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
            }

            if (wind_generation) inputValuesList[scenarioIndex].windSolarChecked[0] = true;
            if (solar_generation) inputValuesList[scenarioIndex].windSolarChecked[1] = true;

            const renewable_generation = calculateRenewables(
              inputValuesList[scenarioIndex].windSolarChecked,
              getParamValue(scenarioIndex, 9),
              wind_generation,
              solar_generation
            );

            let price_i_take_new;
            let price_i_feed_new;
            let time_series_new;
            let price_c_new;
            let volume_c_new;
            const result = calculateMarkets(inputValuesList[scenarioIndex].imbalanceCongestionChecked, price_i_take, price_i_feed, time_series, price_c, volume_c);

            if (result === null) {
              console.log("Error null");
              newbuttonText[scenarioIndex] = localization.importButtonText2;
              return;
            }
            [price_i_take_new, price_i_feed_new, time_series_new, price_c_new, volume_c_new] = result;

            const updatedDataset = {
              timesteps: timestepsList,
              price_i_take: price_i_take_new,
              price_i_feed: price_i_feed_new,
              time_series: time_series_new,
              price_c: price_c_new,
              volume_c: volume_c_new,
              solar_generation: solar_generation,
              wind_generation: wind_generation,
              renewable_generation: renewable_generation,
              weekly_intervals_int: weeklyIntervalsData,
            };

            changeInputValues(scenarioIndex, { dataset: updatedDataset });

            //updateResults(null, null, null, null, solar_generation, wind_generation, renewable_generation, null, null, scenarioIndex);

            const newIsModelImported = [...isModelImported];
            newIsModelImported[scenarioIndex] = true;
            setIsModelImported(newIsModelImported);

            console.log("successfully imported model");
            //set button text to file name without the extension so untill the dot
            newbuttonText[scenarioIndex] = file.name.substring(0, file.name.lastIndexOf("."));

            resolve();
          };
          reader.onerror = reject;
          reader.readAsBinaryString(file);
        });
      } catch (e) {
        console.error("Error reading file:", e);
        newbuttonText[scenarioIndex] = localization.importButtonText2;
        setButtonText(newbuttonText);
      }
    } catch (e) {
      console.error("Error reading file:", e);
      newbuttonText[scenarioIndex] = localization.importButtonText2;
    }
    setButtonText(newbuttonText);
    event.target.value = null;
  };

  useEffect(() => {
    // This will scroll the container to the end whenever the scenarios array changes
    if (containerRef.current) {
      containerRef.current.scrollLeft = containerRef.current.scrollWidth;
    }
  }, [labelScenarios]); // Dependency array includes labelScenarios

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="content-box small">
      <div className="box-content">
        <div className="tabs-container" ref={containerRef}>
          {labelScenarios.map((scenario, index) => (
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

        {labelScenarios.map((scenario, scenarioIndex) =>
          activeTabInput === scenario ? (
            <div key={scenario} className="scenario-box">
              <div className="subtitle-label-wrapper">
                <label className="subtitle-label">{scenario}</label>
                {labelScenarios.length >= 2 && (
                  <span className="remove-icon" onClick={() => removeScenario(scenario, scenarioIndex)}>
                    {localization.removeScenario}
                  </span>
                )}
              </div>

              {inputValuesList[scenarioIndex].batteryparams.map((field, index) => (
                <div key={`field-${index}`}>
                  {index === 2 ? (
                    <>
                      <div className="slider-container">
                        <label className="slider-label" htmlFor="bess-slider">
                          {localization.sliderName}
                          {inputValuesList[scenarioIndex].bess_ratio} C
                        </label>
                        <input
                          type="range"
                          id="bess-slider"
                          name="bess-slider"
                          min="0"
                          max={allowedBessRatios.length - 1}
                          step="1"
                          value={allowedBessRatios.indexOf(inputValuesList[scenarioIndex].bess_ratio)}
                          onChange={(e) => {
                            changeInputValues(scenarioIndex, { bess_ratio: allowedBessRatios[e.target.value] });
                          }}
                        />
                      </div>

                      <label className="table-label extra-spacing">
                        {localization.maxSocName}
                        <strong>
                          {inputValuesList[scenarioIndex].bess_ratio && getParamValue(scenarioIndex, 1)
                            ? formatNumbers(parseFloat(getParamValue(scenarioIndex, 1)) / parseFloat(inputValuesList[scenarioIndex].bess_ratio))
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
                        name="amount"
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
                    <>
                    <div className="button-container">
                      <label className="button-label">{localization.transportCostTitle}</label>                      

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
                      
                      <div className="button-container">
                        <label className="button-label">Fixed kWcontract</label>

                        <input
                          type="checkbox"
                          id="customCheckboxWind"
                          className="styled-checkbox"
                          checked={inputValuesList[scenarioIndex].fixedkWcontract}
                          onChange={(event) => {
                            const newInputValuesList = [...inputValuesList];

                            // Get the scenario object at the specified index
                            const scenario = newInputValuesList[scenarioIndex];

                            // Toggle the fixedkWcontract value
                            scenario.fixedkWcontract = event.target.checked;

                            setInputValuesList(newInputValuesList)

                          }}
                        />

                      </div>

                      {inputValuesList[scenarioIndex].fixedkWcontract && (
                        <div className="field-container">
                          <label className="label_input">Fixed kWcontract value (MW)</label>
                          <input
                            className="entry_input_field"
                            type="number"
                            name="amount"
                            id={`input12`}
                            placeholder={0}
                            value={inputValuesList[scenarioIndex].kWfixedvalue || ''}
                            onChange={(event) => {
                              const newInputValuesList = [...inputValuesList];

                              // Get the scenario object at the specified index
                              const scenario = newInputValuesList[scenarioIndex];

                              // Update the kwValue
                              scenario.kWfixedvalue = event.target.value;

                              // Update the state
                              setInputValuesList(newInputValuesList);
                            }}
                          />
                        </div>
                      )}

                      <div className="button-container">
                        <label className="button-label">Use kWmaxgewogen</label>

                        <input
                          type="checkbox"
                          id="customCheckboxWind"
                          className="styled-checkbox"
                          checked={inputValuesList[scenarioIndex].kWmaxweighted}
                          onChange={(event) => {
                            const newInputValuesList = [...inputValuesList];

                            // Get the scenario object at the specified index
                            const scenario = newInputValuesList[scenarioIndex];

                            // Toggle the kWmaxweighted value
                            scenario.kWmaxweighted = event.target.checked;

                            setInputValuesList(newInputValuesList)

                          }}
                        />

                      </div>

                      <div className="button-container">
                        <label className="button-label">Weekly</label>

                        <input
                          type="checkbox"
                          id="checkBoxtapeconductor"
                          className="styled-checkbox"
                          name="conductor.stranding"
                          checked={inputValuesList[scenarioIndex].transportCostType === "week"}
                          onChange={(event) => {
                            const newInputValuesList = [...inputValuesList];

                            // Get the scenario object at the specified index
                            const scenario = newInputValuesList[scenarioIndex];

                            scenario.transportCostType = "week"
                            setInputValuesList(newInputValuesList)
                            index = yearOptions.indexOf(selectedYearTC[scenarioIndex])
                         
                              const batteryParameters = inputValuesList[scenarioIndex].batteryparams.map((param, i) => {
                                if (i === 5) {
                                  return { ...param, placeholder: kw_contract_week[index] };
                                } else if (i === 6) {
                                  return { ...param, placeholder: kw_max_week[index] };
                                } else if (i === 7) {
                                  return { ...param, placeholder: vastrecht[index] };
                                } else if (i === 10) {
                                  return { ...param, placeholder: tckWh_cost[index] };
                                }
                                return param; // Return unchanged for other params
                              });
                              scenario.batteryparams = batteryParameters
                              setInputValuesList(newInputValuesList)
                          
                          }}
                        />
                        <label className="button-label">Monthly</label>
                        <input
                          type="checkbox"
                          id="checkBoxtapeconductor"
                          className="styled-checkbox"
                          name="conductor.stranding"
                          checked={inputValuesList[scenarioIndex].transportCostType === "month"}
                          onChange={(event) => {
                            const newInputValuesList = [...inputValuesList];

                            // Get the scenario object at the specified index
                            const scenario = newInputValuesList[scenarioIndex];

                            scenario.transportCostType = "month"
                            
                            setInputValuesList(newInputValuesList)
                            index = yearOptions.indexOf(selectedYearTC[scenarioIndex])

                            const batteryParameters = inputValuesList[scenarioIndex].batteryparams.map((param, i) => {
                              if (i === 5) {
                                return { ...param, placeholder: kw_contract_month[index] };
                              } else if (i === 6) {
                                return { ...param, placeholder: kw_max_month[index] };
                              } else if (i === 7) {
                                return { ...param, placeholder: vastrecht[index] };
                              } else if (i === 10) {
                                return { ...param, placeholder: tckWh_cost[index] };
                              }
                              return param; // Return unchanged for other params
                            });
                            scenario.batteryparams = batteryParameters
                            setInputValuesList(newInputValuesList)
                          }}
                        />
                      </div>
                    </>
                  ) : null}
                </div>
              ))}              

              <div className="button-container">
                <label className="button-label">{localization.year}</label>

                <div className="dropdown-menu">
                  <button
                    onClick={() => {
                      const newIsYearMenuOpen = [...isYearDataMenuOpen];
                      newIsYearMenuOpen[scenarioIndex] = !newIsYearMenuOpen[scenarioIndex];
                      setIsYearDataMenuOpen(newIsYearMenuOpen);
                    }}
                    className={`dropdown-button ${
                      (!inputValuesList[scenarioIndex].imbalanceCongestionChecked[0] ||
                        (inputValuesList[scenarioIndex].imbalanceCongestionChecked[0] &&
                          inputValuesList[scenarioIndex].dataset.price_i_take &&
                          inputValuesList[scenarioIndex].dataset.price_i_feed &&
                          inputValuesList[scenarioIndex].dataset.time_series)) &&
                      (!inputValuesList[scenarioIndex].imbalanceCongestionChecked[1] ||
                        (inputValuesList[scenarioIndex].imbalanceCongestionChecked[1] &&
                          inputValuesList[scenarioIndex].dataset.price_c &&
                          inputValuesList[scenarioIndex].dataset.volume_c))
                        ? ""
                        : "action-needed-button"
                    }`}
                  >
                    {selectedYearData[scenarioIndex]}
                  </button>

                  {isYearDataMenuOpen[scenarioIndex] && (
                    <div className="dropdown-options">
                      {yearMarketOptions.map((option, index) => (
                        <div key={index + "  yeardropdown"} onClick={handleYearDataClick(scenarioIndex, option)} className="dropdown-option">
                          {option}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="button-container">
                <div className={`label-checkbox-wrapper ${!inputValuesList[scenarioIndex].imbalanceCongestionChecked[0] ? "disabled" : ""}`}>
                  <label className="button-label">{localization.imbalance}</label>
                  <div className="checkbox-container">
                    <input
                      type="checkbox"
                      id="customCheckboxWind"
                      className="styled-checkbox"
                      defaultChecked={inputValuesList[scenarioIndex].imbalanceCongestionChecked[0]}
                      onChange={checkBox(scenarioIndex, 0, false)}
                    />
                    <input
                      type="file"
                      id="fileInput"
                      style={{ display: "none" }}
                      accept=".xlsx,.csv"
                      onChange={(event) => handleFileChange(scenarioIndex, event)}
                    />
                  </div>
                </div>
                <button
                  className={`tabscenario`}
                  disabled={!inputValuesList[scenarioIndex].imbalanceCongestionChecked[0]}
                  onClick={handleImportClick}
                >
                  {localization.import}
                </button>
              </div>

              <div className="button-container">
                <div className={`label-checkbox-wrapper ${!inputValuesList[scenarioIndex].imbalanceCongestionChecked[1] ? "disabled" : ""}`}>
                  <label className="button-label">{localization.congestion}</label>
                  <div className="checkbox-container">
                    <input
                      type="checkbox"
                      id="customCheckboxSolar"
                      className="styled-checkbox"
                      defaultChecked={inputValuesList[scenarioIndex].imbalanceCongestionChecked[1]}
                      onChange={checkBox(scenarioIndex, 1, false)}
                    />
                    <input
                      type="file"
                      id="fileInput"
                      style={{ display: "none" }}
                      accept=".xlsx,.csv"
                      onChange={(event) => handleFileChange(scenarioIndex, event)}
                    />
                  </div>
                </div>
                <button
                  className={`tabscenario`}
                  disabled={!inputValuesList[scenarioIndex].imbalanceCongestionChecked[1]}
                  onClick={handleImportClick}
                >
                  {localization.import}
                </button>
              </div>

              <div className="button-container">
                <label className="button-label">{localization.renewableData}</label>
                <input
                  type="file"
                  id="fileInput"
                  style={{ display: "none" }}
                  accept=".xlsx,.csv"
                  onChange={(event) => handleFileChange(scenarioIndex, event)}
                />
                <button
                  className={`button overflow_text ${inputValuesList[scenarioIndex].dataset.renewable_generation ? "" : "action-needed-button"}`}
                  onClick={handleImportClick}
                >
                  {buttonText[scenarioIndex]}
                </button>
              </div>

              <div className="checkbox-group-container">
                {inputValuesList[scenarioIndex].dataset.wind_generation && (
                  <>
                    <label className="label_input" htmlFor="customCheckboxWind">
                      {localization.WindCheckbox}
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
                  </>
                )}

                {inputValuesList[scenarioIndex].dataset.solar_generation && (
                  <>
                    <label className="label_input" htmlFor="customCheckboxSolar">
                      {localization.SolarCheckbox}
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
                  </>
                )}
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
            </div>
          ) : null
        )}

        <div className="button-container">
          <label className="slider-label">{localization.selectedSolverText}</label>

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
                      checkIfAllowedToSolve(isServerRunning, inputValuesList, option);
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
                  {runStatus.length > 1 ? `Task ${index}: ` : null}
                  <strong>{status}</strong>
                </label>
              </div>
            ))
          : null}
      </div>
    </div>
  );
}

export default InputBox;
