import React from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { formatNumbers } from '../utils';

function ResultBox ({ inputValues, calculatedMarketRenewables, marketGraphConfigs, calculatedTransportCosts, calculatedExpensiveInfo, expenseGraphConfigs, daySelect, setDaySelect, getParamValue, activeTab, setActiveTab}) {
    
    //-------------------------------FUNCTIONS---------------------------------------

    //Change day select
    const handleDaySelectChange = (event) => {
        let value = parseInt(event.target.value);
        value = Math.min(365, Math.max(1, value || 1));  // Ensure value is between 1 and 365

        setDaySelect(value);
    };

    //Change day select with buttons
    const handleDayButtonClick = (increment) => {
        setDaySelect(Math.min(365, Math.max(1, daySelect + increment)));
    };

    //Expand graph
    const expandGraph = (index) => {
      console.log("expanding", index);
    };

    //-------------------------------RENDER---------------------------------------
    return (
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
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(marketGraphConfigs.priceIconfig)} />
                    </div>                      
                  )}

                  {marketGraphConfigs.congestionConfig && (
                    <div className="graph-item large">
                        <Bar data={marketGraphConfigs.congestionConfig.data} options={marketGraphConfigs.congestionConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(marketGraphConfigs.congestionConfig)} />   
                    </div>                      
                  )}

                  {marketGraphConfigs.renGenConfig && (
                    <div className="graph-item large">
                        <Line data={marketGraphConfigs.renGenConfig.data} options={marketGraphConfigs.renGenConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(marketGraphConfigs.renGenConfig)}/>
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
                          <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(calculatedTransportCosts.ChargePeakConfig)} />   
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
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(calculatedTransportCosts.ChargePeakConfig)} />   
                    </div>                      
                  )}
                  {expenseGraphConfigs.socConfig && (
                    <div className="graph-item large">
                        <Line data={expenseGraphConfigs.socConfig.data} options={expenseGraphConfigs.socConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(expenseGraphConfigs.socConfig)} />   
                    </div>                      
                  )}
                  {expenseGraphConfigs.ImbalanceChargingConfig && (
                    <div className="graph-item large">
                        <Bar data={expenseGraphConfigs.ImbalanceChargingConfig.data} options={expenseGraphConfigs.ImbalanceChargingConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(expenseGraphConfigs.ImbalanceChargingConfig)} />   
                    </div>                      
                  )}
                  {expenseGraphConfigs.CongestionChargingConfig && (
                    <div className="graph-item large">
                        <Bar data={expenseGraphConfigs.CongestionChargingConfig.data} options={expenseGraphConfigs.CongestionChargingConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(expenseGraphConfigs.CongestionChargingConfig)} />   
                    </div>                      
                  )}
                  {expenseGraphConfigs.chargingGridRenConfig && (
                    <div className="graph-item large">
                        <Line data={expenseGraphConfigs.chargingGridRenConfig.data} options={expenseGraphConfigs.chargingGridRenConfig.options} />
                        <img src="/cablepooling/img/expand-graph.png" alt="Expand" className="expand-icon" onClick={() => expandGraph(expenseGraphConfigs.chargingGridRenConfig)} />   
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
    );
}

export default ResultBox;