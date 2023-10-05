import React from 'react';

function ScenarioBox ({inputValues, isScenarioMenuOpen, setIsScenarioMenuOpen, setSelectedScenario, isYearMenuOpen, setIsYearMenuOpen, 
    selectedYear, setSelectedYear, scenarios, setScenarios, kw_contract, kw_max, vastrecht, yearOptions, selectedYearText}) {
    
    const scenarioOptions = ["Transport costs", "Battery capacity", "Efficiency"];

    // Function to create Transport Cost Scenario
    const createTransportCostScenario = () => {
        setIsYearMenuOpen([...isYearMenuOpen, false]);
        setSelectedYear([...selectedYear, selectedYearText]);
    
        return {
            id: 99,
            year: "",
            fields: [
                { label: 'kwmax', value: null },
                { label: 'kwcontract', value: null },
                { label: 'vastrecht', value: null },
            ]
        };
    };
    
    // Function to create Battery Capacity Scenario
    const createBatteryCapacityScenario = () => {
        return {
            id: 88,
            fields: [
                { label: 'charge_rate', value: null },
                { label: 'discharge_rate', value: null },
        ]
        };
    };

    // Function to create Battery Capacity Scenario
    const createEfficiencyScenario = () => {
        return {
            id: 77,
            fields: [
                { label: 'efficiency', value: null },
        ]
        };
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

    const handleInputChange = (scenarioIndex, fieldIndex, event) => {
        const newScenarios = [...scenarios];

        // Check if scenarioIndex is out of bounds
        if (newScenarios[scenarioIndex] === undefined) {
            console.error(`Scenario index ${scenarioIndex} is out of bounds.`);
            return;
        }

        if (newScenarios[scenarioIndex].fields === undefined) {
            console.error(`Fields are undefined for scenario index ${scenarioIndex}.`);
            return;
        }
        
        // Check if fieldIndex is out of bounds
        if (newScenarios[scenarioIndex].fields[fieldIndex] === undefined) {
            console.error(`Field index ${fieldIndex} is out of bounds for scenario index ${scenarioIndex}.`);
            return;
        }
        newScenarios[scenarioIndex].fields[fieldIndex].value = event.target.value;
        setScenarios(newScenarios);
    };

    const removeScenario = (scenarioIndex) => {
        const newScenarios = [...scenarios];
        newScenarios.splice(scenarioIndex, 1);
        setScenarios(newScenarios);
    };

    return (
        <>
            <div className="box-title">Scenarios</div>       
            
            {scenarios.map((scenario, scenarioIndex) => {
              return scenario.id === 99 ? (  // Only showing for 'Transport costs'
                
                <div key={scenarioIndex}>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex}: Transport costs</label>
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
                                {yearOptions.map((option, index) => (
                                    <div 
                                    key={index}
                                    onClick={() => {
                                        const newSelectedYear = [...selectedYear];
                                        newSelectedYear[scenarioIndex] = option;
                                        setSelectedYear(newSelectedYear);

                                        const newIsYearMenuOpen = [...isYearMenuOpen];
                                        newIsYearMenuOpen[scenarioIndex] = false;
                                        setIsYearMenuOpen(newIsYearMenuOpen);

                                        const newScenarios = [...scenarios];
                                        const targetScenario = newScenarios[scenarioIndex];

                                        if (Array.isArray(targetScenario.fields)) {
                                            targetScenario.fields.forEach(field => {
                                              switch (field.label) {
                                                case 'kwmax':
                                                  field.value = kw_max[index];
                                                  break;
                                                case 'kwcontract':
                                                  field.value = kw_contract[index];
                                                  break;
                                                case 'vastrecht':
                                                  field.value = vastrecht[index];
                                                  break;
                                                default:
                                                  break;
                                                }
                                            }); 
                                        }                                
                                        setScenarios(newScenarios);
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
                        let value;
                        switch (index) {
                            case 0: // kwcontract
                                value = kw_contract[yearIndex];
                                break;
                            case 1: // kwmax
                                value = kw_max[yearIndex];
                                break;
                            case 2: // vastrecht
                                value = vastrecht[yearIndex];
                                break;
                            default:
                                value = null;
                                break;
                        }

                        return (
                            <div key={index} className={`field-container`}>
                                <label className="label_input" htmlFor={`input${scenarioIndex}${index}`}>{field.label}</label>
                                <input 
                                    className="entry_input_field" 
                                    type="number"
                                    id={`input${scenarioIndex}${index}`}
                                    value={value || ''}
                                    onChange={event => handleInputChange(scenarioIndex, index, event)}
                                />
                            </div>
                        );
                    })}

                    <hr className="hr" />                    
                </div>
              ) : 
              // Only showing for 'Battery capacity'
              scenario.id === 88 ? (
                <>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex}: Battery capacity</label>
                        <span className="remove-icon" onClick={() => removeScenario(scenarioIndex)}>✖</span>
                    </div>

                    <div className={`field-container`}>
                        <label className="label_input" htmlFor={`input${scenarioIndex}1`}>Charge_rate (MW)</label>
                        <input 
                            className="entry_input_field" 
                            type="number"
                            id={`input${scenarioIndex}1`}
                            onChange={event => handleInputChange(scenarioIndex, 0, event)}
                        />
                    </div>

                    <div className={`field-container`}>
                        <label className="label_input" htmlFor={`input${scenarioIndex}2`}>Discharge_rate (MW)</label>
                        <input 
                            className="entry_input_field" 
                            type="number"
                            id={`input${scenarioIndex}2`}
                            onChange={event => handleInputChange(scenarioIndex, 1, event)}
                        />
                    </div>

                    <hr className="hr" />
                </>
              ) : 
              scenario.id === 77 ? (
                <div key={scenarioIndex}>
                    <div className="subtitle-label-wrapper">
                        <label className="subtitle-label">Scenario {scenarioIndex}: Efficiency</label>
                        <span className="remove-icon" onClick={() => removeScenario(scenarioIndex)}>
                            <img src="cablepooling/img/close.png" alt="" />
                        </span>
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
                    <button onClick={() => setIsScenarioMenuOpen(!isScenarioMenuOpen)} 
                    className={`scenario_button`}>
                    {"+"}
                    </button>
                    
                    {isScenarioMenuOpen && (
                        <div className="dropdown-options">
                            {scenarioOptions.map((option, index) => (
                                <div 
                                    key={index}
                                    onClick={() => {
                                        setSelectedScenario(option);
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
