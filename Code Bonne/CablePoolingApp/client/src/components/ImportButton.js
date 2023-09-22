import React, { useState } from 'react';
import * as XLSX from 'xlsx'; // Excel handling library

// Component for the file import button
function ImportButton({setInputValues, setIsModelImported}) {  
    const [buttonText, setButtonText] = useState('Import model');
    const [modelYear, setModelYear] = useState("");
  
    // Handler to trigger the file input
    //TODO:remove??
    const handleImportClick = () => {
      document.getElementById('fileInput').click();
    };

    const cleanAndExtractData = (jsonData, field, key) => {
      return Object.values(jsonData.reduce((acc, row) => {
        let value = row[key];
        if (value) {
          value = parseFloat(value.replace('€', '').replace(',', '.').replace(' ', '').trim());
        } else {
          value = null;
        }
    
        if (!acc[row[field]]) {
          acc[row[field]] = [];
        }
        
        acc[row[field]].push(value);
    
        return acc;
      }, {})).flat();
    }
    

    const handleFileChange = async (event) => {
      const file = event.target.files[0];
      console.log("Choosing file")
  
      // If no file is selected, return immediately
      if (!file) return;
    
      setButtonText('Loading Model...');
      try {
        const reader = new FileReader();
        await new Promise((resolve, reject) => {
          reader.onload = resolve;
          reader.onerror = reject;
          reader.readAsBinaryString(file);
        });
    
        const data = reader.result;

        //FIXME: manual get from excel
        const workbook = XLSX.read(data, { type: 'binary' });
        const worksheet1 = workbook.Sheets[workbook.SheetNames[0]];
        const worksheet2 = workbook.Sheets[workbook.SheetNames[1]];
        const jsonData1 = XLSX.utils.sheet_to_json(worksheet1, { raw: false });
        const jsonData2 = XLSX.utils.sheet_to_json(worksheet2, { raw: false });
    
        const timestepsList = Object.keys(jsonData1);
    
        const priceICharge = cleanAndExtractData(jsonData1, 't', 'Charge Price I');
        const priceIDischarge = cleanAndExtractData(jsonData1, 't', 'Discharge Price I');
        const priceC = cleanAndExtractData(jsonData1, 't', 'Price C');
        const volumeC = cleanAndExtractData(jsonData1, 't', 'Volume C');
        const renewableGeneration = cleanAndExtractData(jsonData1, 't', 'Renewable Energy Generation');
        const solarGeneration = cleanAndExtractData(jsonData2, 't', 'Solar Generation ');

        const weeklyIntervalsData = [];
        const quartersInWeek = 672;
        for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
            weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
        }

        const excelBaseDate = new Date(1900, 0, 1); // January 1, 1900
        const cellValue = worksheet1['A2'].v;
              
        
        if (typeof cellValue === 'number') {
          const dateObj = new Date(excelBaseDate);
          dateObj.setDate(excelBaseDate.getDate() + cellValue - 2); // subtracting 2 accounts for Excel's leap year bug

          const year = dateObj.getFullYear();
          setModelYear(year.toString());
        } else {
          console.error("A2 value is not a recognized format:", cellValue);
        }
                    
        setInputValues(prevState => ({
          ...prevState,
          dataset: {
            timesteps: timestepsList,
            priceICharge,
            priceIDischarge,
            priceC,
            volumeC,
            renewableGeneration,
            solarGeneration,
            weeklyIntervals: weeklyIntervalsData,
            YearDataset: modelYear
          }
        }));
    
        setIsModelImported(true);
        console.log("successfully imported model")
        setButtonText(file.name);
      } catch (e) {
        console.error("Error reading file:", e);
        setButtonText('Error!');
      }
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
        <button className="button" onClick={handleImportClick}>{buttonText}</button>
      </div>
    );
  }

  export default ImportButton;