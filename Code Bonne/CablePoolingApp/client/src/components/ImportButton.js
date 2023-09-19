import React, { useState } from 'react';
import * as XLSX from 'xlsx'; // Excel handling library
import GraphService from './GraphService';

// Component for the file import button
function ImportButton({setYearDataset,
    setIsModelImported, 
    setWeeklyIntervals, 
    setPriceICharge, 
    setPriceIDischarge, 
    setPriceC, 
    setVolumeC, 
    setRenewableGeneration, 
    setSolarGeneration,
    setTimesteps,
    setPriceIConfig,
    setRenGenConfig,
    setImbalanceDetails,
    setCongestionDetails,
    setRenGenDetails,
    setCongestionConfig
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
          //FIXME: manual get from excel
          const workbook = XLSX.read(data, { type: 'binary' });
          const worksheet = workbook.Sheets[workbook.SheetNames[0]];
          const worksheet2 = workbook.Sheets[workbook.SheetNames[1]];          
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: false });
          const jsonData2 = XLSX.utils.sheet_to_json(worksheet2, { raw: false });
                      
          const timestepsList = Object.keys(jsonData);
          setTimesteps(timestepsList);
  
          const weeklyIntervalsData = [];
          const quartersInWeek = 672;
          for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
              weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
          }
          setWeeklyIntervals(weeklyIntervalsData);
  
          const priceICharge = Object.values(timestepsList.reduce((acc, t) => {
            let chargePrice = jsonData[t]['Charge Price I'];
            if (chargePrice) {
                chargePrice = parseFloat(chargePrice.replace('€', '').replace(',', '.').replace(' ', '').trim());
            } else {
                chargePrice = null;
            }
            acc[t] = chargePrice;
            return acc;
          }, {}));
          setPriceICharge(priceICharge);
          const priceIDischarge = Object.values(timestepsList.reduce((acc, t) => {
            let dischargePrice = jsonData[t]['Discharge Price I'];
            if (dischargePrice) {
                dischargePrice = parseFloat(dischargePrice.replace('€', '').replace(',', '.').replace(' ', '').trim());
            } else {
                dischargePrice = null;
            }
            acc[t] = dischargePrice;
            return acc;
          }, {}));
          setPriceIDischarge(priceIDischarge); 
          const priceC = Object.values(timestepsList.reduce((acc, t) => {
            let price = jsonData[t]['Price C'];
            if (price) {
                price = parseFloat(price.replace('€', '').replace(',', '.').replace(' ', '').trim());
            } else {
                price = null;
            }
            acc[t] = price;
            return acc;
          }, {}));
          setPriceC(priceC);       
          const volumeC = Object.values(timestepsList.reduce((acc, t) => {const volume = jsonData[t]['Volume C']; acc[t] = volume ? volume : null; return acc;}, {}));
          setVolumeC(volumeC);   
          const renewableGeneration = Object.values(timestepsList.reduce((acc, t) => {
            acc[t] = parseFloat(jsonData[t]['Renewable Energy Generation']);
            return acc;
          }, {}));
          setRenewableGeneration(renewableGeneration);

          const solarGeneration = Object.values(timestepsList.reduce((acc, t) => {
            let solar = jsonData2[t]['Solar Generation '];            
            if (solar) {
              solar = parseFloat(solar.replace('€', '').replace(',', '.').replace(' ', '').trim());
            } else {
              solar = null;
            }
            acc[t] = solar;
            return acc;
          }, {}));
          setSolarGeneration(solarGeneration);

          const excelBaseDate = new Date(1900, 0, 1); // January 1, 1900
          const cellValue = worksheet['A2'].v;
                
          if (typeof cellValue === 'number') {
            const dateObj = new Date(excelBaseDate);
            dateObj.setDate(excelBaseDate.getDate() + cellValue - 2); // subtracting 2 accounts for Excel's leap year bug
  
            const year = dateObj.getFullYear();
            setModelYear(year.toString());
            setYearDataset(year.toString());
          } else {
            console.error("A2 value is not a recognized format:", cellValue);
          }
  
          const maxPrice = Math.max(Math.max(...priceICharge), Math.max(...priceIDischarge));
          const minPrice = Math.min(Math.min(...priceICharge), Math.min(...priceIDischarge));
          setImbalanceDetails([maxPrice, minPrice]);
  
          const validPriceC = priceC.filter(value => value !== null && value !== undefined);
          const maxPriceC = validPriceC.length > 0 ? Math.max(...validPriceC) : 0;
          const minPriceC = validPriceC.length > 0 ? Math.min(...validPriceC) : 0;
          const occurancePriceC = 100 * validPriceC.length / priceC.length;
          setCongestionDetails([maxPriceC, minPriceC, occurancePriceC]);
  
          const maxRenGen = Math.max(...renewableGeneration);
          const minRenGen = Math.min(...renewableGeneration);
          const averageRenGen = renewableGeneration.reduce((a, b) => a + b, 0) / renewableGeneration.length;
          setRenGenDetails([maxRenGen, minRenGen, averageRenGen]);
  
          setIsModelImported(true);
            
          console.log("successfully imported model")
  
          setButtonText(file.name);
  
          //Graph Charge, discharge
          const priceIconfigtemp = GraphService.PriceIchargeChart(priceICharge, priceIDischarge, 1);
          setPriceIConfig(priceIconfigtemp);
  
          //Graph congestion
          const congestionconfigtemp = GraphService.CongestionChart(priceC, volumeC, 1);
          setCongestionConfig(congestionconfigtemp);
  
          //Graph Ren Gen
          const renGenconfigtemp = GraphService.RenGenChart(renewableGeneration, solarGeneration, 1);
          setRenGenConfig(renGenconfigtemp)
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
        <button className="button" onClick={handleImportClick}>{buttonText}</button>
      </div>
    );
  }

  export default ImportButton;