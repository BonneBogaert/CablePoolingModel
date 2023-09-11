import React, {useState, useEffect} from 'react';
import DropdownMenu from './DropdownMenu';
import './styles.css';
import './slider_style.css'

function WebApp() {
  const [inputFields, setInputFields] = useState([
    { label: "Efficiency (%)", placeholder: "0.922" },
          { label: "Charge_rate (MW)", placeholder: "56" },
          { label: "Discharge_rate (MW)", placeholder: "56" },
          { label: "Charge_cost (€)", placeholder: "41.79" },
          { label: "Discharge_cost (€)", placeholder: "41.79" },
          { label: "Curtailment_cost (€/MWh)", placeholder: "74.48" },
          { label: "KWcontract_costs (€/MWh)", placeholder: "54480" },
          { label: "KWmax_costs (€/MWh)", placeholder: "3840" },
          { label: "Vastrecht (€/year)", placeholder: "0" }
  ]);

  const [data, setData] = useState([{}])

        useEffect(() => {
          fetch('/members').then(
            res => res.json()
          ).then(
            data => {
              setData(data); 
              console.log(data)
            }
          )
        }, [])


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
                  <div className="box-content"> {/* <-- This is the new wrapping div */}
                      <div className="box-title">Input fields</div>

                      {inputFields.map((field, index) => (
                          <div key={index} className="field-container">
                              <label className="label_input" htmlFor={`input${index}`}>{field.label}</label>
                              <input 
                                  className="entry_input_field" 
                                  type="text" 
                                  id={`input${index}`}
                                  placeholder={field.placeholder}
                              />
                          </div>
                      ))}

                      <div className="slider-container">
                        <label className="slider-label" htmlFor="bess-slider">Bess slider(2.0c)</label>
                        <input type="range" id="bess-slider" name="bess-slider" min="0.25" max="2" step="0.25" defaultValue="1" />
                      </div>

                      <div className="button-container">
                        <label className="button-label">Dataset</label>
                        <button className="button">Import model</button>
                      </div>

                      <div className="button-container">
                        <label className="slider-label">Solver</label>
                        <DropdownMenu />
                      </div>

                      <div className="solve-button-container">
                        <button className="button">Solve</button>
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