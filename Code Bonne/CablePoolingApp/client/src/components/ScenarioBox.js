import React from 'react';
import { formatNumbers } from '../utils';

function ScenarioBox ({inputValues, isScenarioMenuOpen, setIsScenarioMenuOpen, isYearMenuOpen, setIsYearMenuOpen, 
    selectedYear, setSelectedYear, scenarios, setScenarios, kw_contract, kw_max, vastrecht, yearScenarioOptions, selectedYearText, yearOptions, setYearScenarioOptions}) {
    
    const scenarioOptions = ["Transport costs", "Battery capacity", "Efficiency"];

    // Function to create Transport Cost Scenario
    const createTransportCostScenario = () => {
        setIsYearMenuOpen([...isYearMenuOpen, false]);
        setSelectedYear([...selectedYear, selectedYearText]);
           
        return {
            id: 99,
            label: "",
            kwmax: null,
            kwcontract: null,
            vastrecht: null            
        };
    };
    
    // Function to create Battery Capacity Scenario
    const createBatteryCapacityScenario = () => {
        return {
            id: 88,
            label: "",
            power_output: null,
            slider_value: 0.5
        };
    };

    // Function to create Battery Capacity Scenario
    const createEfficiencyScenario = () => {
        return {
            id: 77,
            efficiency: null
        };
    };

    const handleSliderChange = (index, value) => {
        const newScenarios = [...scenarios];
        newScenarios[index].slider_value = value;
        setScenarios(newScenarios);
    };
    
    const addScenario = (index) => {
        let newScenario = null;
    
        switch (index) {
        case 0: //Transport costs
            newScenario = createTransportCostScenario();
            break;
        case 1: //Battery capacity
            newScenario = createBatteryCapacityScenario();
            break;
        case 2: //Efficiency 
            newScenario = createEfficiencyScenario();
            break;    
        default:
            break;
        }
    
        setScenarios([...scenarios, newScenario]);
    };

    const handleInputChange = (scenarioIndex, fieldName, event, extra=null) => {
        // Clone the existing state so as not to mutate it directly
        const newScenarios = [...scenarios];
      
        // Check if scenarioIndex is out of bounds
        if (newScenarios[scenarioIndex] === undefined) {
          console.error(`Scenario index ${scenarioIndex} is out of bounds.`);
          return;
        }
      
        // Update the field value
        if (fieldName in newScenarios[scenarioIndex]) {
          newScenarios[scenarioIndex][fieldName] = event.target.value;
          if (extra) {
            newScenarios[scenarioIndex].label = event.target.value + " MW";
          }
        } else {
          console.error(`Field name ${fieldName} is not valid for scenario index ${scenarioIndex}.`);
          return;
        }
      
        // Update the state
        setScenarios(newScenarios);
    };      

    const removeScenario = (scenarioIndex) => {
        const newScenarios = [...scenarios];
        newScenarios.splice(scenarioIndex, 1);
        setScenarios(newScenarios);
    };

    const calculateMaxStateOfCharge = (scenario) => {
        if(scenario.slider_value && scenario.power_output) {
          return formatNumbers(parseFloat(scenario.power_output) / parseFloat(scenario.slider_value));
        }
        return null;
    }      

    return (
        <>
            <div className="box-title">Scenarios</div>       
            
            {scenarios.map((scenario, scenarioIndex) => {
              return scenario.id === 99 ? (  // Only showing for 'Transport costs'
                
                <div key={scenarioIndex + " 99"}>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex+2}: Transport costs</label>
                        <span className="remove-icon" onClick={() => removeScenario(scenarioIndex)}>✖</span>
                    </div>

                    <div className="center-container">
                        <div className="dropdown-menu">      
                            <button 
                                onClick={() => {
                                    const newIsYearMenuOpen = [...isYearMenuOpen];
                                    newIsYearMenuOpen[scenarioIndex] = !newIsYearMenuOpen[scenarioIndex];
                                    setIsYearMenuOpen(newIsYearMenuOpen);
                                }}
                                className={`dropdown-button ${selectedYear[scenarioIndex] !== selectedYearText ? '' : 'action-needed-button'}`}>
                                {selectedYear[scenarioIndex] || selectedYearText}
                            </button>
                            
                            {isYearMenuOpen[scenarioIndex] && (
                                <div className="dropdown-options">
                                {yearScenarioOptions.map((option, index) => (
                                    <div 
                                    key={scenarioIndex + " - " +index + " 99"}
                                    onClick={() => {
                                        const newSelectedYear = [...selectedYear];
                                        newSelectedYear[scenarioIndex] = option;
                                        setSelectedYear(newSelectedYear);

                                        const newIsYearMenuOpen = [...isYearMenuOpen];
                                        newIsYearMenuOpen[scenarioIndex] = false;
                                        setIsYearMenuOpen(newIsYearMenuOpen);

                                        // Create a new copy of scenarios
                                        const newScenarios = [...scenarios];
                                        const yearIndex = yearOptions.indexOf(option);

                                        // Directly update properties on the object at scenarioIndex
                                        newScenarios[scenarioIndex].label = option;
                                        newScenarios[scenarioIndex].kwmax = kw_max[yearIndex];
                                        newScenarios[scenarioIndex].kwcontract = kw_contract[yearIndex];
                                        newScenarios[scenarioIndex].vastrecht = vastrecht[yearIndex];

                                        // Set the updated scenarios back to state
                                        setScenarios(newScenarios);

                                        const newYearScenarioOptions = [...yearScenarioOptions];
                                        newYearScenarioOptions.splice(yearScenarioOptions.indexOf(option), 1);
                                        setYearScenarioOptions(newYearScenarioOptions);
                                    }}
                                    className="dropdown-option">
                                    {option}
                                    </div>
                                ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {inputValues.batteryparams.slice(-3).map((field, index) => {
                        // Finding the index based on selected year for the scenario
                        const yearIndex = yearOptions.indexOf(selectedYear[scenarioIndex]);
                        
                        // Getting the value based on the field
                        let value, fieldName;
                        switch (index) {
                            case 0: // kwcontract
                                value = kw_contract[yearIndex];
                                fieldName = 'kwcontract';
                                break;
                            case 1: // kwmax
                                value = kw_max[yearIndex];
                                fieldName = 'kwmax';
                                break;
                            case 2: // vastrecht
                                value = vastrecht[yearIndex];
                                fieldName = 'vastrecht';
                                break;
                            default:
                                break;
                        }

                        return (
                            <div key={scenarioIndex + '-' + index} className={`field-container`}>
                                <label className="label_input" htmlFor={`input${scenarioIndex}${index}`}>{field.label}</label>
                                <input 
                                    className="entry_input_field" 
                                    type="number"
                                    id={`input${scenarioIndex}${index}`}
                                    value={value || ''}
                                    onChange={event => handleInputChange(scenarioIndex, fieldName, event)}
                                />
                            </div>
                        );
                    })}

                    <hr className="hr" />                    
                </div>
              ) : 
              // Only showing for 'Battery capacity'
              scenario.id === 88 ? (
                <div key={scenarioIndex + " 88"}>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex+2}: Battery capacity</label>
                        <span className="remove-icon" onClick={() => removeScenario(scenarioIndex)}>✖</span>
                    </div>

                    <div className="slider-container">
                        <label className="slider-label" htmlFor="bess-slider">Bess ratio {scenarios[scenarioIndex].slider_value} C</label>
                        <input type="range" id="bess-slider" name="bess-slider" min="0.25" max="2" step="0.25" value={scenarios[scenarioIndex].slider_value} onChange={(e) => handleSliderChange(scenarioIndex, e.target.value)}/>
                    </div>

                    <div className={`field-container`}>
                        <label className="label_input" htmlFor={`input${scenarioIndex}1`}>Power Output (MW)</label>
                        <input 
                            className="entry_input_field" 
                            type="number"
                            id={`input${scenarioIndex}1`}
                            onChange={event => handleInputChange(scenarioIndex, 'power_output' , event, 'label')}
                        />
                    </div>

                    <label className="table-label">Maximal State of Charge (MWh): <strong>{calculateMaxStateOfCharge(scenarios[scenarioIndex])}</strong></label>

                    <hr className="hr" />
                </div>
              ) : 
              scenario.id === 77 ? (
                <div key={scenarioIndex + " 77"}>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex+2}: Efficiency</label>
                        <span className="remove-icon" onClick={() => removeScenario(scenarioIndex)}>✖</span>
                    </div>

                    <div className={`field-container`}>
                        <label className="label_input" htmlFor={`input${scenarioIndex}1`}>Efficiency (%)</label>
                        <input 
                            className="entry_input_field" 
                            type="number"
                            id={`input${scenarioIndex}1`}
                            onChange={event => handleInputChange(scenarioIndex, 0, event)}
                        />
                    </div>

                    <hr className="hr" />
                </div>
              ) : null
            })}

            <div className="center-container">
                <div className="dropdown-menu">
                    <button onClick={() => {
                        if (scenarios.length === 0) {
                            setIsScenarioMenuOpen(!isScenarioMenuOpen)
                        } else {
                            const id = scenarios[0].id;
                            if (id === 99) {
                                addScenario(0);
                            } else if (id === 88) {
                                addScenario(1);
                            } else if (id === 77) {
                                addScenario(2);
                            }
                        }
                    }} 
                    className={`scenario_button`}>
                    {"+"}
                    </button>
                    
                    {isScenarioMenuOpen && (
                        <div className="dropdown-options">
                            {scenarioOptions.map((option, index) => (
                                <div 
                                    key={index + " scenariooptions"}
                                    onClick={() => {
                                        setIsScenarioMenuOpen(false);

                                        addScenario(index);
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

          </>
    );
}

export default ScenarioBox;
