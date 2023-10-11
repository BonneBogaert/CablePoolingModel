import React, { useMemo } from "react";
import { Bar, Line } from "react-chartjs-2";
import { formatNumbers } from "../utils";
import GraphService from "./GraphService";

function ResultBox({
  inputValues,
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
  dataset,
}) {
  //-------------------------------FUNCTIONS---------------------------------------
  const safeRetrieveNested = (obj, firstKey, secondKey = null, index = null) => {
    const retrieveValue = (value) => {
      if (index !== null && Array.isArray(value) && value.length > index) {
        return formatNumbers(value[index]);
      } else if (Array.isArray(value) && value.length > 0) {
        return `${formatNumbers(value[0])} ${value[1] !== null ? `(${formatNumbers(value[1], 1)}%)` : ""}`;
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

  const safeRetrievedWithIndex = (obj, ...args) => {
    return args.reduce((accumulator, currentValue) => {
      if (accumulator === null || accumulator === undefined) {
        return null;
      }
      if (currentValue === null || currentValue === undefined) {
        return formatNumbers(accumulator);
      }
      if (Array.isArray(accumulator) && !isNaN(currentValue)) {
        // If accumulator is an array and currentValue is a number, return the corresponding element
        return formatNumbers(accumulator[currentValue]);
      }
      return formatNumbers(accumulator[currentValue]);
    }, obj);
  };

  const chargePeakConfig = useMemo(() => GraphService.ChargePeakBarChart(calculatedTransportCosts), [calculatedTransportCosts]);

  //-------------------------------RENDER---------------------------------------
  return (
    <div className="content-box large">
      <div className="tabs-container">
        <button className={`tab ${activeTab === "tab1" ? "active" : ""}`} id="tab1" onClick={() => setActiveTab("tab1")}>
          Markets & Renewables
        </button>
        <button className={`tab ${activeTab === "tab2" ? "active" : ""}`} id="tab2" onClick={() => setActiveTab("tab2")}>
          Transport costs
        </button>
        <button className={`tab ${activeTab === "tab3" ? "active" : ""}`} id="tab3" onClick={() => setActiveTab("tab3")}>
          Expenses
        </button>
        {Object.keys(inputSolver).length > 1 && inputSolver[Object.keys(inputSolver)[0]].label.includes("MW") && (
          <button className={`tab ${activeTab === "tab4" ? "active" : ""}`} id="tab4" onClick={() => setActiveTab("tab4")}>
            Battery size comparison
          </button>
        )}
      </div>

      {activeTab === "tab1" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Markets & Renewables</label>

              {dataset && (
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
                Maximum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.imbalanceDetails, 0)}</strong>
              </label>
              <label className="table-label">
                Minimum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.imbalanceDetails, 1)}</strong>
              </label>

              <hr />

              <label className="table-label">
                <strong>Congestion market</strong>
              </label>

              <label className="table-label">
                Maximum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.congestionDetails, 0)}</strong>
              </label>
              <label className="table-label">
                Minimum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.congestionDetails, 1)}</strong>
              </label>
              <label className="table-label">
                Occurrence (%): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.congestionDetails, 2)}</strong>
              </label>

              <hr />

              <label className="table-label">
                <strong>Renewable generation</strong>
              </label>

              <label className="table-label">
                Maximum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.renGenDetails, 0)}</strong>
              </label>
              <label className="table-label">
                Minimum (€): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.renGenDetails, 1)}</strong>
              </label>
              <label className="table-label">
                Occurrence (%): <strong>{safeRetrievedWithIndex(calculatedMarketRenewables.renGenDetails, 2)}</strong>
              </label>
            </div>
          </div>
          <div className="graph-content">
            <div className="graph-content-box">
              {marketGraphConfigs.priceIconfig && (
                <div className="graph-item large">
                  <Bar data={marketGraphConfigs.priceIconfig.data} options={marketGraphConfigs.priceIconfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(marketGraphConfigs.priceIconfig, "Bar")}
                  />
                </div>
              )}

              {marketGraphConfigs.congestionConfig && (
                <div className="graph-item large">
                  <Bar data={marketGraphConfigs.congestionConfig.data} options={marketGraphConfigs.congestionConfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(marketGraphConfigs.congestionConfig, "Bar")}
                  />
                </div>
              )}

              {marketGraphConfigs.renGenConfig && (
                <div className="graph-item large">
                  <Line data={marketGraphConfigs.renGenConfig.data} options={marketGraphConfigs.renGenConfig.options} />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(marketGraphConfigs.renGenConfig, "Line")}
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
              <label className="subtitle-label">Transport costs</label>

              <div className="tabs-container">
                {Object.keys(inputSolver).length > 1 &&
                  Object.keys(inputSolver)
                    .sort((a, b) => {
                      if (inputSolver[a].label && inputSolver[b].label) {
                        const numA = parseFloat(inputSolver[a].label.match(/\d+/)[0]);
                        const numB = parseFloat(inputSolver[b].label.match(/\d+/)[0]);
                        return numA - numB;
                      }
                      return 0;
                    })
                    .map((field, index) => {
                      const tabID = `tab${index + 1}`;
                      return (
                        <>
                          <button
                            key={tabID}
                            className={`tabscenario ${activeResultsTab === tabID ? "active" : ""}`}
                            id={tabID}
                            onClick={() => {
                              setActiveResultsTab(tabID);
                              setActiveTaskID(field);
                            }}
                          >
                            {inputSolver[field].label}
                          </button>

                          <hr />
                        </>
                      );
                    })}
              </div>

              <label className="table-label">
                Realised transport costs (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "TotTransport")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "KWContract")}</strong>
                </label>

                <label className="table-label">KWMax (€):</label>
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
                          <tr key={index}>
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
                Possible transport costs [{inputSolver[activeTaskID] ? inputSolver[activeTaskID].power_output : ""} MW] (€):{" "}
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleTotTransport")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleKWContract")}</strong>
                </label>
                <label className="table-label">
                  KWMax (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PossibleKWMax")}</strong>
                </label>
              </div>

              <hr className="hr" />

              <label className="table-label">
                Potential transport costs [{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialPeakSize")} MW] (€):{" "}
                <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialTotTransport")}</strong>
              </label>

              <div className="cost_container">
                <label className="table-label">
                  KWContract (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialKWContract")}</strong>
                </label>
                <label className="table-label">
                  KWMax (€): <strong>{safeRetrieveNested(calculatedTransportCosts[activeTaskID], "PotentialKWMax")}</strong>
                </label>
              </div>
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
      {activeTab === "tab3" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Expenses</label>

              <div className="tabs-container">
                {Object.keys(inputSolver).length > 1 &&
                  Object.keys(inputSolver)
                    .sort((a, b) => {
                      const numA = parseFloat(inputSolver[a].label.match(/\d+/)[0]);
                      const numB = parseFloat(inputSolver[b].label.match(/\d+/)[0]);
                      return numA - numB;
                    })
                    .map((field, index) => {
                      const tabID = `tab${index + 1}`;
                      return (
                        <>
                          <button
                            key={tabID}
                            className={`tabscenario ${activeResultsTab === tabID ? "active" : ""}`}
                            id={tabID}
                            onClick={() => {
                              setActiveResultsTab(tabID);
                              setActiveTaskID(field);
                            }}
                          >
                            {inputSolver[field].label}
                          </button>
                          <hr />
                        </>
                      );
                    })}
              </div>

              {
                /*random to check*/ calculatedExpensiveInfo[activeTaskID] && (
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
                )
              }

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
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].ImbalanceChargingConfig && (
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
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].CongestionChargingConfig && (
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
              {expenseGraphConfigs[activeTaskID] && expenseGraphConfigs[activeTaskID].revenuePowerMarkets && (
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
      {activeTab === "tab4" && (
        <div className="result-container">
          <div className="table-content">
            <div className="table-content-box">
              <label className="subtitle-label">Battery size comparison</label>
            </div>
          </div>
          <div className="graph-content">
            <div className="graph-content-box">
              {batteryComparisonGraphConfig && batteryComparisonGraphConfig.revenuePowerRelation && (
                <div className="graph-item large">
                  <Line
                    data={batteryComparisonGraphConfig.revenuePowerRelation.data}
                    options={batteryComparisonGraphConfig.revenuePowerRelation.options}
                  />
                  <img
                    src="/cablepooling/img/expand-graph.png"
                    alt="Expand"
                    className="expand-icon"
                    onClick={() => expandGraph(batteryComparisonGraphConfig.revenuePowerRelation, "Line")}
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
