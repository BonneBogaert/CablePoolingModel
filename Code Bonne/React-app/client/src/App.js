// Necessary imports from React library and external libraries
import React, {useState, useEffect} from 'react';
import * as XLSX from 'xlsx'; // Excel handling library
import DropdownMenu from './DropdownMenu'; // Dropdown component import
// Style imports
import './Styles/styles.css';
import './Styles/style_slider.css';
import './Styles/style_button.css';
import './Styles/style_text.css';

// Component for the file import button
function ImportButton({ 
  setIsModelImported, 
  setWeeklyIntervals, 
  setWeeklyIntervalsCount, 
  setPriceICharge, 
  setPriceIDischarge, 
  setPriceC, 
  setVolumeC, 
  setRenewableGeneration, 
  setTimesteps 
}) {  
  const [buttonText, setButtonText] = useState('Import model');
  const [modelYear, setModelYear] = useState("");

  // Handler to trigger the file input
  //TODO:remove
  const handleImportClick = () => {
    document.getElementById('fileInput').click();
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];

    console.log("Choosing file")

    // If no file is selected, return immediately
    if (!file) return;

    setButtonText('Loading Model...');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = evt.target.result;

      try {
        const workbook = XLSX.read(data, { type: 'binary' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: false });

        const excelBaseDate = new Date(1900, 0, 1); // January 1, 1900
        const cellValue = workbook.Sheets[workbook.SheetNames[0]]['A2'].v;


        
        const timestepsList = Object.keys(jsonData);
        setTimesteps(timestepsList);

        console.log("timesteps", timestepsList)

        const weeklyIntervalsData = [];
        for (let i = 0; i < timestepsList.length; i += 672) {
            weeklyIntervalsData.push(timestepsList.slice(i, i + 672));
        }
        setWeeklyIntervals(weeklyIntervalsData);
        setWeeklyIntervalsCount(weeklyIntervalsData.length);

        setPriceICharge(timestepsList.reduce((acc, t) => ({ ...acc, [t]: jsonData[t]['Charge Price I'] }), {}));
        setPriceIDischarge(timestepsList.reduce((acc, t) => ({ ...acc, [t]: jsonData[t]['Discharge Price I'] }), {}));
        setPriceC(timestepsList.reduce((acc, t) => {
            const price = jsonData[t]['Price C'];
            return { ...acc, [t]: price ? price : null };
        }, {}));
        setVolumeC(timestepsList.reduce((acc, t) => {
            const volume = jsonData[t]['Volume C'];
            return { ...acc, [t]: volume ? volume : null };
        }, {}));
        setRenewableGeneration(timestepsList.reduce((acc, t) => ({ ...acc, [t]: jsonData[t]['Renewable Energy Generation'] }), {}));   
        
        if (typeof cellValue === 'number') {
          const dateObj = new Date(excelBaseDate);
          dateObj.setDate(excelBaseDate.getDate() + cellValue - 2); // subtracting 2 accounts for Excel's leap year bug

          const year = dateObj.getFullYear();
          setModelYear(year.toString());
        } else {
          console.error("A2 value is not a recognized format:", cellValue);
        }

        setIsModelImported(true);
          
        console.log("successfully imported model")

        setButtonText(file.name);
      } catch (e) {
        console.error("Error reading file:", e);
        setButtonText('Error!');
      }
    };
    
    reader.onerror = () => {
      console.error("File reading failed.");
      setButtonText('Error!');
    };

    reader.readAsBinaryString(file);

    event.target.value = null;
  };

  return (
    <div className="button-container">
      <label className="button-label">Dataset</label>
      <input 
        type="file" 
        id="fileInput" 
        style={{ display: 'none' }} 
        accept=".xlsx,.csv" 
        onChange={handleFileChange}
      />
      {modelYear && <span className="year-label">{modelYear}</span>}
      <button className="button" onClick={handleImportClick}>{buttonText}</button>
    </div>
  );
}

// The main component for the web application
function WebApp() {
  // States for input fields and fetched data
  const [inputFields, setInputFields] = useState([
    { label: "Efficiency (%)", placeholder: "0.922", value: ""  },
    { label: "Charge_rate (MW)", placeholder: "56", value: ""  },
    { label: "Discharge_rate (MW)", placeholder: "56", value: ""  },
    { label: "Charge_cost (€)", placeholder: "41.79", value: ""  },
    { label: "Discharge_cost (€)", placeholder: "41.79", value: ""  },
    { label: "Curtailment_cost (€/MWh)", placeholder: "74.48", value: ""  },
    { label: "KWcontract_costs (€/MWh)", placeholder: "54480", value: ""  },
    { label: "KWmax_costs (€/MWh)", placeholder: "3840", value: ""  },
    { label: "Vastrecht (€/year)", placeholder: "0", value: ""  }
  ]);

  const [isSolverSelected, setIsSolverSelected] = useState(false);
  const [isModelImported, setIsModelImported] = useState(false);  

  const [solveButtonText, setSolveButtonText] = useState("Solve");

  const [weeklyIntervals, setWeeklyIntervals] = useState(null);
  const [weeklyIntervalsCount, setWeeklyIntervalsCount] = useState(null);
  const [priceICharge, setPriceICharge] = useState(null);
  const [priceIDischarge, setPriceIDischarge] = useState(null);
  const [priceC, setPriceC] = useState(null);
  const [volumeC, setVolumeC] = useState(null);
  const [renewableGeneration, setRenewableGeneration] = useState(null);
  const [timesteps, setTimesteps] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(null);
  const [isSolveButtonDisabled, setIsSolveButtonDisabled] = useState(false);

  const [data, setData] = useState([{}])

  const handleInputChange = (index, event) => {
    const newInputFields = [...inputFields];
    newInputFields[index].value = event.target.value;
    setInputFields(newInputFields);
  };

  const [sliderValue, setSliderValue] = useState(2.0); // Initial value

  const handleSolveClick = () => {
    if (weeklyIntervalsCount !== null && 
      priceICharge !== null && 
      priceIDischarge !== null && 
      priceC !== null && 
      volumeC !== null && 
      renewableGeneration !== null && timesteps !== null) {
        setStartTime(Date.now());

        setIsSolveButtonDisabled(true);

        console.log("Solving...")

        setSolveButtonText("Solving...");

        const finalEntries = inputFields.map(field => {
          return field.value === "" ? parseFloat(field.placeholder) : parseFloat(field.value);
        });

        console.log("final entries", finalEntries)

        //slider value
        const bess_cvalue = parseFloat(sliderValue);

        const payload = {
          timesteps,
          priceICharge,
          priceIDischarge,
          priceC,
          volumeC,
          renewableGeneration,
          efficiency: finalEntries[0],
          charge_rate: finalEntries[1],
          discharge_rate: finalEntries[2],
          bess_cvalue,
          charge_cost: finalEntries[3],
          discharge_cost: finalEntries[4],
          curtailment_cost: finalEntries[5],
          weeklyIntervals,
          weeklyIntervalsCount,
          kwcontract_costs: finalEntries[6],
          KWmax_costs: finalEntries[7],
        };

        fetch('/compute_model', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        })
        .then(response => response.json())
        .then(data => {
          const taskId = data.task_id;
        
          const pollStatus = () => {
            fetch(`/compute_status/${taskId}`)
            .then(response => {
              if (response.status === 404) {
                console.log("Task not found. Stopping polling.");
                clearInterval(interval); // Stop polling
                return Promise.reject("Task not found");
              }
              return response.json();
            })
            .then(statusData => {
              console.log(`Task Status: ${statusData.state}`);
              
              if (statusData.state === 'SUCCESS') {
                // Handle the result from the server here
                console.log(statusData.result);
                
                setSolveButtonText("Solve");
                const timeTaken  = (Date.now() - startTime) / 1000;
                console.log(`Solving took ${timeTaken} seconds.`);
                setElapsedTime(timeTaken);
                setIsSolveButtonDisabled(false);
              } else if (statusData.state === 'FAILURE') {
                console.error("Error: Computation failed.");
                setSolveButtonText("Error! Try Again.");
                setIsSolveButtonDisabled(false);
              } else {
                // Task is still pending or in progress, continue polling
              }
            })
            .catch(error => {
              console.error("Error:", error);
              setSolveButtonText("Error! Try Again.");
              setIsSolveButtonDisabled(false);
            });
          };
        
          // Start polling for status
          const interval = setInterval(pollStatus, 5000); // Polling every 5 seconds
        })
        .catch(error => {
          console.error("Error:", error);
          setSolveButtonText("Error! Try Again.");
          setIsSolveButtonDisabled(false);
        });         
    } else {
      console.error("Error: not all data has been imported.");
    }    
  };

  //layout of screen
  return (
    <div className="container">
      <header className="header">
        <div className="logo-container">
          <img src="/Ventolines_Logo.png" alt="Ventolines Logo" />
        </div>          
        <div className="title-container">
          Cable Pooling Model
        </div>
      </header> 

      <div className="content-container">
        <div className="content-box small">
          <div className="box-content">
            <div className="box-title">Input fields</div>

            <hr />

            {inputFields.map((field, index) => (
                <div key={index} className="field-container">
                    <label className="label_input" htmlFor={`input${index}`}>{field.label}</label>
                    <input 
                        className="entry_input_field" 
                        type="text" 
                        id={`input${index}`}
                        placeholder={field.placeholder}
                        value={field.value}
                        onChange={event => handleInputChange(index, event)}
                    />
                </div>
            ))}

            <div className="slider-container">
              <label className="slider-label" htmlFor="bess-slider">Bess slider {sliderValue} C</label>
              <input type="range" id="bess-slider" name="bess-slider" min="0.25" max="2" step="0.25" value={sliderValue} onChange={(e) => setSliderValue(e.target.value)} />
            </div>

            <hr />

            <ImportButton 
              setIsModelImported={setIsModelImported}
              setWeeklyIntervals={setWeeklyIntervals}
              setWeeklyIntervalsCount={setWeeklyIntervalsCount}
              setPriceICharge={setPriceICharge}
              setPriceIDischarge={setPriceIDischarge}
              setPriceC={setPriceC}
              setVolumeC={setVolumeC}
              setRenewableGeneration={setRenewableGeneration}
              setTimesteps={setTimesteps}
            />
            <div className="button-container">
              <label className="slider-label">Solver</label>
              <DropdownMenu setIsSolverSelected={setIsSolverSelected} />
            </div>

            <div className="solve-button-container">
              <button className="button" onClick={handleSolveClick} disabled={!(isSolverSelected && isModelImported && !isSolveButtonDisabled)}>
                {solveButtonText}
              </button>
            </div>
          </div>  
        </div>

        <div className="content-vertical-container"> 
            <div className="content-box slim">
              <div className="box-title">Run info</div>                
            </div>
            <div className="content-box large">
              <div className="box-title">Results</div>
            </div>
        </div>
      </div>
    </div>
  ); 
}

export default WebApp;