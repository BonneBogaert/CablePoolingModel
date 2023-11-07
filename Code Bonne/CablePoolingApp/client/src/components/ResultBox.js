import React, { useMemo, useState } from "react";
import { Bar, Line } from "react-chartjs-2";
import { formatNumbers } from "../utils";
import GraphService from "./GraphService";

function ResultBox({
  inputSolver,
  calculatedMarketRenewables,
  marketGraphConfigs,
  calculatedTransportCosts,
  calculatedExpensiveInfo,
  expenseGraphConfigs,
  daySelect,
  setActiveResultsTab,
  activeResultsTab,
  activeTab,
  setActiveTab,
  setActiveTaskID,
  activeTaskID,
  expandGraph,
  handleDayButtonClick,
  handleDaySelectChange,
  batteryComparisonGraphConfig,
  batteryComparisonData,
  dataset,
  intersectionSelector,
  handleThresholdButtonClick,
  handleThresholdSelectChange,
  activeBatteryYear,
  setActiveBatteryYear,
  yearComparisonName,
}) {
  const [activeBatteryYearTab, setActiveBatteryYearTab] = useState("tabyear1"); // Track active graph tab, default is first one

  //-------------------------------FUNCTIONS---------------------------------------
  const safeRetrieveNested = (obj, firstKey, secondKey = null, index = null, extra_text = null) => {
    const retrieveValue = (value) => {
      if (index !== null && Array.isArray(value) && value.length > index) {
        return formatNumbers(value[index]);
      } else if (Array.isArray(value) && value.length > 0) {
        return `${formatNumbers(value[0])} ${value[1] !== null ? `(${formatNumbers(value[1], 1)}% ${extra_text != null ? extra_text : ""})` : ""}`;
      } else if (value !== null && !Array.isArray(value)) {
        return formatNumbers(value);
      }
      return "";
    };

    if (obj && obj.hasOwnProperty(firstKey) && obj[firstKey] !== null) {
      const firstValue = obj[firstKey];
      if (secondKey !== null && firstValue.hasOwnProperty(secondKey) && firstValue[secondKey] !== null) {
        return retrieveValue(firstValue[secondKey]);
      }
      return retrieveValue(firstValue);
    }
    return "";
  };

  const chargePeakConfig = useMemo(() => GraphService.ChargePeakBarChart(calculatedTransportCosts), [calculatedTransportCosts]);

  const allListsAreEqual = (lists) => {
    //inside the lists there are task ids, compare every dataset from every taskid against eachother and return true if they are all equal
    const firstTaskID = Object.keys(lists)[0];
    const firstTaskIDDataset = lists[firstTaskID];
    for (const taskID in lists) {
      if (JSON.stringify(lists[taskID]) !== JSON.stringify(firstTaskIDDataset)) {
        return false;
      }
    }
    return true;
  };

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="content-box large">
      <div className="tabs-container">
        <button className={`tab ${activeTab === "tab1" ? "active" : ""}`} id="tab1" onClick={() => setActiveTab("tab1")}>
          Input dataset
        </button>
        <button className={`tab ${activeTab === "tab2" ? "active" : ""}`} id="tab2" onClick={() => setActiveTab("tab2")}>
          Expenses
        </button>
        <button className={`tab ${activeTab === "tab3" ? "active" : ""}`} id="tab3" onClick={() => setActiveTab("tab3")}>
          Transport costs
        </button>
        {Object.keys(inputSolver).length > 0 &&
          Object.values(inputSolver).some(
            (input) => input.power_output !== inputSolver[Object.keys(inputSolver)[0]].power_output && input.power_output !== 1
          ) && (
            <button className={`tab ${activeTab === "tab4" ? "active" : ""}`} id="tab4" onClick={() => setActiveTab("tab4")}>
              Battery power comparison
            </button>
          )}
        {Object.keys(inputSolver).length > 0 &&
          Object.values(inputSolver).some(
            (input) => input.Bess_value !== inputSolver[Object.keys(inputSolver)[0]].Bess_value && input.power_output !== 1
          ) && (
            <button className={`tab ${activeTab === "tab5" ? "active" : ""}`} id="tab5" onClick={() => setActiveTab("tab5")}>
              Battery depth comparison
            </button>
          )}
        <div className="label_input corner-string">
          {Object.keys(inputSolver).length > 0 && inputSolver[activeTaskID].session_label ? inputSolver[activeTaskID].session_label : ""}
        </div>
      </div>

      {activeTab === "tab1" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Markets & Renewables</label>

              <div className="tabs-container">
                {Object.keys(inputSolver).length > 1 &&
                  !allListsAreEqual(dataset) &&
                  Object.keys(inputSolver)
                    .sort((a, b) => {
                      let numA = 0,
                        numB = 0;

                      // Assume that inputSolver[a] and inputSolver[b] are the actual objects
                      const objA = inputSolver[a];
                      const objB = inputSolver[b];

                      // Check and perform match
                      if (objA && objA.label && typeof objA.label === "string") {
                        const matchA = objA.label.match(/\d+/);
                        numA = matchA ? parseFloat(matchA[0]) : 0;
                      }

                      if (objB && objB.label && typeof objB.label === "string") {
                        const matchB = objB.label.match(/\d+/);
                        numB = matchB ? parseFloat(matchB[0]) : 0;
                      }

                      return numA - numB;
                    })
                    .map((field, index) => {
                      //if (inputSolver[field].label !== "testPower") {
                      const tabID = `tab${index + 1}`;

                      return (
                        <button
                          key={tabID}
                          className={`tabscenario ${activeResultsTab === tabID ? "active" : ""}`}
                          id={tabID}
                          onClick={() => {
                            setActiveResultsTab(tabID);
                            setActiveTaskID(field);
                          }}
                        >
                          {inputSolver[field] && inputSolver[field].label ? inputSolver[field].label : "Unnamed"} {/* Added a fallback */}
                        </button>
                      );
                    })}
              </div>

              {dataset[activeTaskID] && (
                <div className="field-container">
                  <label className="label_input">Day of year selector: </label>
                  <button className="day-button" onClick={() => handleDayButtonClick(-1)}>
                    -
                  </button>
                  <input className="entry_input_field_day" type="number" min="1" max="365" onChange={handleDaySelectChange} value={daySelect} />
                  <button className="day-button" onClick={() => handleDayButtonClick(1)}>
                    +
                  </button>
                </div>
              )}

              <hr />

              <label className="table-label">
                <strong>Imbalance market</strong>
              </label>

              <label className="table-label">
                Maximum (€): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "imbalanceDetails", 0)}</strong>
              </label>
              <label className="table-label">
                Minimum (€): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "imbalanceDetails", 1)}</strong>
              </label>

              <hr />

              <label className="table-label">
                <strong>Congestion market</strong>
              </label>

              <label className="table-label">
                Maximum (€): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "congestionDetails", 0)}</strong>
              </label>
              <label className="table-label">
                Minimum (€): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "congestionDetails", 1)}</strong>
              </label>
              <label className="table-label">
                Occurrence (%): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "congestionDetails", 2)}</strong>
              </label>

              <hr />

              <label className="table-label">
                <strong>Renewable generation</strong>
              </label>

              {dataset[activeTaskID] && dataset[activeTaskID].solar_generation && dataset[activeTaskID].wind_generation && (
                <div className="cost_container">
                  <label className="table-label">
                    Maximum ~ODN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "renGenDetails", 0)}</strong>
                  </label>
                  <label className="table-label">
                    Minimum ~LDN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "renGenDetails", 1)}</strong>
                  </label>
                  <label className="table-label">
                    Average (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "renGenDetails", 2)}</strong>
                  </label>
                  <label className="table-label">
                    Occurrence generating (%): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "renGenDetails", 3)}</strong>
                  </label>
                  <label className="table-label">
                    Vollasturen (h): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "renGenDetails", 4)}</strong>
                  </label>
                </div>
              )}

              {dataset[activeTaskID] && dataset[activeTaskID].wind_generation && (
                <>
                  <label className="table-label">
                    <strong>Wind</strong>
                  </label>
                  <div className="cost_container">
                    <label className="table-label">
                      Maximum ~ODN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "windGenDetails", 0)}</strong>
                    </label>
                    <label className="table-label">
                      Minimum ~LDN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "windGenDetails", 1)}</strong>
                    </label>
                    <label className="table-label">
                      Average (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "windGenDetails", 2)}</strong>
                    </label>
                    <label className="table-label">
                      Occurrence generating (%): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "windGenDetails", 3)}</strong>
                    </label>
                    <label className="table-label">
                      Vollasturen (h): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "windGenDetails", 4)}</strong>
                    </label>
                  </div>
                </>
              )}

              {dataset[activeTaskID] && dataset[activeTaskID].solar_generation && (
                <>
                  <label className="table-label">
                    <strong>Solar</strong>
                  </label>

                  <div className="cost_container">
                    <label className="table-label">
                      Maximum ~ODN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "solarGenDetails", 0)}</strong>
                    </label>
                    <label className="table-label">
                      Minimum ~LDN (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "solarGenDetails", 1)}</strong>
                    </label>
                    <label className="table-label">
                      Average (MW): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "solarGenDetails", 2)}</strong>
                    </label>
                    <label className="table-label">
                      Occurrence generating (%): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "solarGenDetails", 3)}</strong>
                    </label>
                    <label className="table-label">
                      Vollasturen (h): <strong>{safeRetrieveNested(calculatedMarketRenewables[activeTaskID], "solarGenDetails", 4)}</strong>
                    </label>
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="graph-content">
            <div className="graph-content-box">
              {Object.keys(inputSolver).length > 0 &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[0] &&
                marketGraphConfigs[activeTaskID] &&
                marketGraphConfigs[activeTaskID].priceIconfig && (
                  <div className="graph-item large">
                    <Bar data={marketGraphConfigs[activeTaskID].priceIconfig.data} options={marketGraphConfigs[activeTaskID].priceIconfig.options} />
                    <img
                      src="/cablepooling/img/expand-graph.png"
                      alt="Expand"
                      className="expand-icon"
                      onClick={() => expandGraph(marketGraphConfigs[activeTaskID].priceIconfig, "Bar")}
                    />
                  </div>
                )}
              {Object.keys(inputSolver).length > 0 &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[1] &&
                marketGraphConfigs[activeTaskID] &&
                marketGraphConfigs[activeTaskID].congestionConfig && (
                  <div className="graph-item large">
                    <Bar
                      data={marketGraphConfigs[activeTaskID].congestionConfig.data}
                      options={marketGraphConfigs[activeTaskID].congestionConfig.options}
                    />
                    <img
                      src="/cablepooling/img/expand-graph.png"
                      alt="Expand"
                      className="expand-icon"
                      onClick={() => expandGraph(marketGraphConfigs[activeTaskID].congestionConfig, "Bar")}
                    />
                  </div>
                )}

              {marketGraphConfigs[activeTaskID] && marketGraphConfigs[activeTaskID].renGenConfig && (
                <div className="graph-item large">
                  <Line data={marketGraphConfigs[activeTaskID].renGenConfig.data} options={marketGraphConfigs[activeTaskID].renGenConfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(marketGraphConfigs[activeTaskID].renGenConfig, "Line")}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {activeTab === "tab2" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Expenses</label>

              <div className="tabs-container">
                {Object.keys(inputSolver).length > 1 &&
                  !allListsAreEqual(calculatedExpensiveInfo) &&
                  Object.keys(inputSolver)
                    .sort((a, b) => {
                      let numA = 0,
                        numB = 0;

                      // Assume that inputSolver[a] and inputSolver[b] are the actual objects
                      const objA = inputSolver[a];
                      const objB = inputSolver[b];

                      // Check and perform match
                      if (objA && objA.label && typeof objA.label === "string") {
                        const matchA = objA.label.match(/\d+/);
                        numA = matchA ? parseFloat(matchA[0]) : 0;
                      }

                      if (objB && objB.label && typeof objB.label === "string") {
                        const matchB = objB.label.match(/\d+/);
                        numB = matchB ? parseFloat(matchB[0]) : 0;
                      }

                      return numA - numB;
                    })
                    .map((field, index) => {
                      //if (inputSolver[field].label !== "testPower") {
                      const tabID = `tab${index + 1}`;

                      return (
                        <button
                          key={tabID}
                          className={`tabscenario ${activeResultsTab === tabID ? "active" : ""}`}
                          id={tabID}
                          onClick={() => {
                            setActiveResultsTab(tabID);
                            setActiveTaskID(field);
                          }}
                        >
                          {inputSolver[field] && inputSolver[field].label ? inputSolver[field].label : "Unnamed"} {/* Added a fallback */}
                        </button>
                      );
                    })}
              </div>

              {calculatedExpensiveInfo[activeTaskID] && (
                <div className="field-container">
                  <label className="label_input">Day of year selector: </label>
                  <button className="day-button" onClick={() => handleDayButtonClick(-1)}>
                    -
                  </button>
                  <input className="entry_input_field_day" type="number" min="1" max="365" onChange={handleDaySelectChange} value={daySelect} />
                  <button className="day-button" onClick={() => handleDayButtonClick(1)}>
                    +
                  </button>
                </div>
              )}

              <hr />

              <label className="table-label">
                Total Revenue (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotRevenue")}</strong>
              </label>

              <label className="table-label">
                Total Revenue (€/MW): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotRevenueMW")}</strong>
              </label>

              <label className="table-label">
                Total profits (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotProfits")}</strong>
              </label>

              <label className="table-label">
                Total profits (€/MW): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotProfitsMW")}</strong>
              </label>

              <label className="table-label">
                Total costs (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotCosts")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  Total charging costs (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotChargingCost")}</strong>
                </label>
                <div className="cost_container">
                  <label className="table-label">
                    Imbalance market (€): {safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotChargingICost")}
                  </label>
                  <label className="table-label">
                    Congestion market (€): {safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotChargingCCost")}
                  </label>
                </div>
                <label className="table-label">
                  Total discharging costs (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotDischargingCost")}</strong>
                </label>
                <div className="cost_container">
                  <label className="table-label">
                    Imbalance market (€): {safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotDischargingICost")}
                  </label>
                  <label className="table-label">
                    Congestion market (€): {safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotDischargingCCost")}
                  </label>
                </div>
                <label className="table-label">
                  Total curtailment costs (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotCurtailment")}</strong>
                </label>
                <label className="table-label">
                  Total transport costs (€): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotTransportCost")}</strong>
                </label>
              </div>

              <label className="table-label">
                Bedrijfstijd, 600h norm (h): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "bedrijfstijd")}</strong>
              </label>

              <label className="table-label">
                Cycles: <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotCycles")}</strong>
              </label>

              <label className="table-label">
                Lifespan (years): <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "TotLifespan")}</strong>
              </label>

              <hr />

              <label className="table-label">
                Revenue Imbalance (€) <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "RevenueImbalance")}</strong>
              </label>

              <label className="table-label">
                Revenue Congestion (€) <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "RevenueCongestion")}</strong>
              </label>

              <label className="table-label">
                Power Imbalance (MW) <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "PowerImbalance")}</strong>
              </label>

              <label className="table-label">
                Power Congestion (MW) <strong>{safeRetrieveNested(calculatedExpensiveInfo[activeTaskID], "PowerCongestion")}</strong>
              </label>
            </div>
          </div>
          <div className="graph-content">
            <div className="graph-content-box">
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].cumulRevenueConfig && (
                <div className="graph-item large">
                  <Bar
                    data={expenseGraphConfigs[activeTaskID].cumulRevenueConfig.data}
                    options={expenseGraphConfigs[activeTaskID].cumulRevenueConfig.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].cumulRevenueConfig, "Bar")}
                  />
                </div>
              )}
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].chargingGridRenConfig && (
                <div className="graph-item large">
                  <Line
                    data={expenseGraphConfigs[activeTaskID].chargingGridRenConfig.data}
                    options={expenseGraphConfigs[activeTaskID].chargingGridRenConfig.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].chargingGridRenConfig, "Line")}
                  />
                </div>
              )}
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].socConfig && (
                <div className="graph-item large">
                  <Line data={expenseGraphConfigs[activeTaskID].socConfig.data} options={expenseGraphConfigs[activeTaskID].socConfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].socConfig, "Line")}
                  />
                </div>
              )}
              {Object.keys(inputSolver).length > 0 &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[0] &&
                expenseGraphConfigs[activeTaskID] &&
                expenseGraphConfigs[activeTaskID].ImbalanceChargingConfig && (
                  <div className="graph-item large">
                    <Bar
                      data={expenseGraphConfigs[activeTaskID].ImbalanceChargingConfig.data}
                      options={expenseGraphConfigs[activeTaskID].ImbalanceChargingConfig.options}
                    />
                    <img
                      src="/cablepooling/img/expand-graph.png"
                      alt="Expand"
                      className="expand-icon"
                      onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].ImbalanceChargingConfig, "Bar")}
                    />
                  </div>
                )}
              {Object.keys(inputSolver).length > 0 &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[1] &&
                expenseGraphConfigs[activeTaskID] &&
                expenseGraphConfigs[activeTaskID].CongestionChargingConfig && (
                  <div className="graph-item large">
                    <Bar
                      data={expenseGraphConfigs[activeTaskID].CongestionChargingConfig.data}
                      options={expenseGraphConfigs[activeTaskID].CongestionChargingConfig.options}
                    />
                    <img
                      src="/cablepooling/img/expand-graph.png"
                      alt="Expand"
                      className="expand-icon"
                      onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].CongestionChargingConfig, "Bar")}
                    />
                  </div>
                )}
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].revenueprofit && (
                <div className="graph-item large">
                  <Bar
                    data={expenseGraphConfigs[activeTaskID].revenueprofit.data}
                    options={expenseGraphConfigs[activeTaskID].revenueprofit.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].revenueprofit, "Bar")}
                  />
                </div>
              )}
              {Object.keys(inputSolver).length > 0 &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[0] &&
                inputSolver[activeTaskID].imbalanceCongestionChecked[1] &&
                expenseGraphConfigs[activeTaskID] &&
                expenseGraphConfigs[activeTaskID].revenuePowerMarkets && (
                  <div className="graph-item large">
                    <Bar
                      data={expenseGraphConfigs[activeTaskID].revenuePowerMarkets.data}
                      options={expenseGraphConfigs[activeTaskID].revenuePowerMarkets.options}
                    />
                    <img
                      src="/cablepooling/img/expand-graph.png"
                      alt="Expand"
                      className="expand-icon"
                      onClick={() => expandGraph(expenseGraphConfigs[activeTaskID].revenuePowerMarkets, "Bar")}
                    />
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
      {activeTab === "tab3" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Transport costs</label>

              <div className="tabs-container">
                {Object.keys(inputSolver).length > 1 &&
                  !allListsAreEqual(calculatedTransportCosts) &&
                  Object.keys(inputSolver)
                    .sort((a, b) => {
                      let numA = 0,
                        numB = 0;

                      // Assume that inputSolver[a] and inputSolver[b] are the actual objects
                      const objA = inputSolver[a];
                      const objB = inputSolver[b];

                      // Check and perform match
                      if (objA && objA.label && typeof objA.label === "string") {
                        const matchA = objA.label.match(/\d+/);
                        numA = matchA ? parseFloat(matchA[0]) : 0;
                      }

                      if (objB && objB.label && typeof objB.label === "string") {
                        const matchB = objB.label.match(/\d+/);
                        numB = matchB ? parseFloat(matchB[0]) : 0;
                      }

                      return numA - numB;
                    })
                    .map((field, index) => {
                      //if (inputSolver[field].label !== "testPower") {
                      const tabID = `tab${index + 1}`;

                      return (
                        <button
                          key={tabID}
                          className={`tabscenario ${activeResultsTab === tabID ? "active" : ""}`}
                          id={tabID}
                          onClick={() => {
                            setActiveResultsTab(tabID);
                            setActiveTaskID(field);
                          }}
                        >
                          {inputSolver[field] && inputSolver[field].label ? inputSolver[field].label : "Unnamed"} {/* Added a fallback */}
                        </button>
                      );
                    })}
              </div>

              <label className="table-label">
                Realised charge peak (kW):
                <br />
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "MaxPeak", null, null, " - of possible max peak")}</strong>
              </label>

              <label className="table-label">
                Realised transport costs (€):
                <br />
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "TotTransport", null, null, " - of possible max TCs")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  Realised KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "KWContract")}</strong>
                </label>

                <label className="table-label">
                  Realised KWMax (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "totalKWMax")}</strong>{" "}
                </label>
                <div className="table-style">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th className="cell-style">
                          <span className="table-text">Weeks</span>
                        </th>
                        <th className="cell-style">
                          <span className="table-text">Chargepeak(kW)</span>
                        </th>
                        <th className="cell-style">
                          <span className="table-text">KWmax(€)</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {calculatedTransportCosts.hasOwnProperty(activeTaskID) &&
                        safeRetrieveNested(calculatedTransportCosts, activeTaskID, "KWMax") !== null &&
                        safeRetrieveNested(calculatedTransportCosts, activeTaskID, "Charge_peak_week") !== null &&
                        Array.from({ length: calculatedTransportCosts[activeTaskID].KWMax.length }).map((_, index) => (
                          <tr key={"transport" + index}>
                            <td className="cell-style">
                              <span className="table-text">Week {index + 1}</span>
                            </td>
                            <td className="cell-style">
                              <span className="table-text">
                                {safeRetrieveNested(calculatedTransportCosts[activeTaskID], "Charge_peak_week", null, index)}
                              </span>
                            </td>
                            <td className="cell-style">
                              <span className="table-text">{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "KWMax", null, index)}</span>
                            </td>
                          </tr>
                        ))}
                      <tr className="cell-style thick-border-top">
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>Total</strong>
                          </span>
                        </td>
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>{safeRetrieveNested(calculatedTransportCosts, activeTaskID, "totalChargePeakWeek")}</strong>
                          </span>
                        </td>
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "totalKWMax")}</strong>
                          </span>
                        </td>
                      </tr>
                      <tr className="cell-style thick-border-top">
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>Max</strong>
                          </span>
                        </td>
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>{safeRetrieveNested(calculatedTransportCosts, activeTaskID, "MaxPeak")}</strong>
                          </span>
                        </td>
                        <td className="cell-style">
                          <span className="table-text">
                            <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "MaxKWMax")}</strong>
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <label className="table-label">
                  Vastrecht (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "TotVastrecht")}</strong>
                </label>
              </div>

              <hr className="hr" />
              <hr className="hr" />

              <label className="table-label">
                Possible max transport costs [
                {Object.keys(inputSolver).length > 0
                  ? Math.min(parseFloat(inputSolver[activeTaskID].power_output), parseFloat(inputSolver[activeTaskID].grid_connection))
                  : ""}{" "}
                MW] (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleTotTransport")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  Possible max KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleKWContract")}</strong>
                </label>
                <label className="table-label">
                  Possible max KWMax (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleKWMax")}</strong>
                </label>
              </div>

              <hr className="hr" />

              <label className="table-label">
                Potential transport costs [{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialPeakSize")} MW] (€):{" "}
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialTotTransport")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  Potential KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialKWContract")}</strong>
                </label>
                <label className="table-label">
                  Potential KWMax (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialKWMax")}</strong>
                </label>
              </div>

              <label className="table-label">
                KWMax reduced due to weeks of lower grid charge (€): <br />
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "KWMaxcostsreduceddueto")}</strong>
              </label>
            </div>
          </div>
          <div className="graph-content">
            <div className="graph-content-box">
              {chargePeakConfig && (
                <div className="graph-item large">
                  <Bar data={chargePeakConfig.data} options={chargePeakConfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(chargePeakConfig, "Bar")}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {(activeTab === "tab4" || activeTab === "tab5") && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">{activeTab === "tab4" ? "Battery Power Comparison" : "Battery Depth Comparison"}</label>

              <div className="tabs-container">
                {Object.keys(batteryComparisonGraphConfig).length > 0 &&
                  Object.keys(batteryComparisonGraphConfig)
                    .sort((a, b) => {
                      let numA = 0,
                        numB = 0;

                      // Assume that inputSolver[a] and inputSolver[b] are the actual objects
                      const objA = batteryComparisonGraphConfig[a];
                      const objB = batteryComparisonGraphConfig[b];

                      // Check and perform match
                      if (objA && objA.label && typeof objA.label === "string") {
                        const matchA = objA.label.match(/\d+/);
                        numA = matchA ? parseFloat(matchA[0]) : 0;
                      }

                      if (objB && objB.label && typeof objB.label === "string") {
                        const matchB = objB.label.match(/\d+/);
                        numB = matchB ? parseFloat(matchB[0]) : 0;
                      }

                      return numA - numB;
                    })
                    .map((field, index) => {
                      const tabID = `tabyear${index + 1}`;

                      return (
                        <button
                          key={tabID}
                          className={`tabscenario ${activeBatteryYearTab === tabID ? "active" : ""}`}
                          id={tabID}
                          onClick={() => {
                            setActiveBatteryYear(field);
                            setActiveBatteryYearTab(tabID);
                          }}
                        >
                          {batteryComparisonGraphConfig[field] ? field : "Unnamed"} {/* Added a fallback */}
                        </button>
                      );
                    })}
              </div>

              {activeTab === "tab4" && activeBatteryYear !== yearComparisonName && (
                <div className="field-container">
                  <label className="label_input">Percentage threshold: </label>
                  <button className="day-button" onClick={() => handleThresholdButtonClick(-1)}>
                    -
                  </button>
                  <input
                    className="entry_input_field_day"
                    type="number"
                    min="0"
                    max="100"
                    onChange={handleThresholdSelectChange}
                    value={intersectionSelector}
                  />
                  <button className="day-button" onClick={() => handleThresholdButtonClick(1)}>
                    +
                  </button>
                </div>
              )}

              <hr />

              {activeTab === "tab4" && activeBatteryYear !== yearComparisonName && (
                <div className="cost_container">
                  <label className="table-label">
                    Chosen battery size (MW): <strong>{safeRetrieveNested(batteryComparisonData[activeBatteryYear], "chosenBattery")}</strong>
                  </label>

                  <label className="table-label">
                    Respective Revenue/MW (kEUR/MW):{" "}
                    <strong>{safeRetrieveNested(batteryComparisonData[activeBatteryYear], "chosenRevenueMW")}</strong>
                  </label>
                </div>
              )}

              {activeTab === "tab5" && activeBatteryYear !== yearComparisonName && (
                <>
                  <label className="table-label">
                    <strong>C Ratios</strong>
                  </label>

                  <div className="cost_container">
                    {Object.entries(batteryComparisonData[activeBatteryYear].final_ratios).map(([key, ratio]) => (
                      <div key={key}>
                        {" "}
                        <label className="table-label">
                          <strong>{key}</strong>
                        </label>
                        <label className="table-label">Ratio: {formatNumbers(ratio)}</label>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="graph-content">
            <div className="graph-content-box">
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].absolutePrice && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].absolutePrice.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].absolutePrice.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].absolutePrice, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].ROCabsolutePrice && (
                <div className="graph-item large">
                  <Bar
                    data={batteryComparisonGraphConfig[activeBatteryYear].ROCabsolutePrice.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].ROCabsolutePrice.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].ROCabsolutePrice, "Bar")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].revenuePercentRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].revenuePercentRelation.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].revenuePercentRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].revenuePercentRelation, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].revenueRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].revenueRelation.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].revenueRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].revenueRelation, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].yearlyPeakRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].yearlyPeakRelation.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].yearlyPeakRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].yearlyPeakRelation, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].ShareTCRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].ShareTCRelation.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].ShareTCRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].ShareTCRelation, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].cyclesRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].cyclesRelation.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].cyclesRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].cyclesRelation, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].revenueAbs && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].revenueAbs.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].revenueAbs.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].revenueAbs, "Line")}
                  />
                </div>
              )}
              {batteryComparisonGraphConfig[activeBatteryYear] && batteryComparisonGraphConfig[activeBatteryYear].revenueMW && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig[activeBatteryYear].revenueMW.data}
                    options={batteryComparisonGraphConfig[activeBatteryYear].revenueMW.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig[activeBatteryYear].revenueMW, "Line")}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ResultBox;
