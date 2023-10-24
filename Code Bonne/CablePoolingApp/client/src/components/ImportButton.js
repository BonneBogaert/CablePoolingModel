import React from "react";
import * as XLSX from "xlsx"; // Excel handling library

// Component for the file import button
function ImportButton({
  setInputValuesList,
  inputValuesList,
  setIsModelImported,
  isModelImported,
  importText,
  buttonText,
  setButtonText,
  gridConnection,
  calculateRenewables,
  scenarioIndex,
  calculateMarkets,
  changeInputValues,
  updateResults,
}) {
  // Handler to trigger the file input
  const handleImportClick = () => {
    console.log("Importing model");
    document.getElementById("fileInput").click();
  };

  //Key: Take
  //Row:{Time: '12:00:00 AM', Solar Generation: '-0.0218', Wind Generation: '141.12', __rowNum__: 1}}
  //field: "t"
  const cleanAndExtractData = (jsonData, key) => {
    if (!jsonData || jsonData.length === 0) {
      return null;
    }

    const result = jsonData.map((row) => {
      if (row.hasOwnProperty(key)) {
        let value = row[key];
        value = parseFloat(value.replace("€", "").replace(",", ".").replace(" ", "").trim());

        if (isNaN(value) || value === undefined || value === "") {
          value = null; // Replace NaN with null
        }

        return value; // Return the value
      }

      return null; // Return null for rows that don't have the specified key
    });

    // Check if there's data in the result
    if (result.some((value) => value !== null)) {
      return result;
    }

    return null;
  };

  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    console.log("Choosing file");

    // If no file is selected, return immediately
    if (!file) return;

    const newbuttonText = [...buttonText];
    newbuttonText[scenarioIndex] = "Loading Model...";

    try {
      const reader = new FileReader();
      await new Promise((resolve, reject) => {
        reader.onload = resolve;
        reader.onerror = reject;
        reader.readAsBinaryString(file);
      });

      const data = reader.result;

      const workbook = XLSX.read(data, { type: "binary" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: false });

      const timestepsList = Object.keys(jsonData);

      //TODO: cell coordinates
      const price_i_charge = cleanAndExtractData(jsonData, "Take");
      const price_i_discharge = cleanAndExtractData(jsonData, "Feed");
      const price_c = cleanAndExtractData(jsonData, "Price_C");
      const volume_c = cleanAndExtractData(jsonData, "Volume_C");
      const solar_generation = cleanAndExtractData(jsonData, "Solar_Generation");
      const wind_generation = cleanAndExtractData(jsonData, "Wind_Generation");

      console.log("price_i_charge", price_i_charge);
      console.log("price_i_discharge", price_i_discharge);
      console.log("price_c", price_c);
      console.log("volume_c", volume_c);
      console.log("solar_generation", solar_generation);
      console.log("wind_generation", wind_generation);

      const weeklyIntervalsData = [];
      const quartersInWeek = 672;
      for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
        weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
      }

      if (wind_generation) inputValuesList[scenarioIndex].windSolarChecked[0] = true;
      if (solar_generation) inputValuesList[scenarioIndex].windSolarChecked[1] = true;

      const renewable_generation = calculateRenewables(
        inputValuesList[scenarioIndex].windSolarChecked,
        gridConnection,
        wind_generation,
        solar_generation
      );

      let price_i_charge_new;
      let price_i_discharge_new;
      let price_c_new;
      let volume_c_new;
      const result = calculateMarkets(
        inputValuesList[scenarioIndex].imbalanceCongestionChecked,
        price_i_charge,
        price_i_discharge,
        price_c,
        volume_c
      );

      if (result === null) {
        console.log("Error null");
        newbuttonText[scenarioIndex] = "Error!";
        return;
      }
      [price_i_charge_new, price_i_discharge_new, price_c_new, volume_c_new] = result;

      const newInputValuesList = [...inputValuesList];
      const updatedDataset = {
        ...newInputValuesList[scenarioIndex].dataset,
        timesteps: timestepsList,
        price_i_charge: price_i_charge_new !== null ? price_i_charge_new : newInputValuesList[scenarioIndex].dataset.price_i_charge,
        price_i_discharge: price_i_discharge_new !== null ? price_i_discharge_new : newInputValuesList[scenarioIndex].dataset.price_i_discharge,
        price_c: price_c_new !== null ? price_c_new : newInputValuesList[scenarioIndex].dataset.price_c,
        volume_c: volume_c_new !== null ? volume_c_new : newInputValuesList[scenarioIndex].dataset.volume_c,
        solar_generation: solar_generation !== null ? solar_generation : newInputValuesList[scenarioIndex].dataset.solar_generation,
        wind_generation: wind_generation !== null ? wind_generation : newInputValuesList[scenarioIndex].dataset.wind_generation,
        renewable_generation: renewable_generation !== null ? renewable_generation : newInputValuesList[scenarioIndex].dataset.renewable_generation,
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
    } catch (e) {
      console.error("Error reading file:", e);
      newbuttonText[scenarioIndex] = "Error!";
    }
    setButtonText(newbuttonText);
    event.target.value = null;
  };

  return (
    <div className="button-container">
      <label className="button-label">Renewable data</label>
      <input type="file" id="fileInput" style={{ display: "none" }} accept=".xlsx,.csv" onChange={handleFileChange} />
      <button
        className={`button ${inputValuesList[scenarioIndex].dataset.renewable_generation ? "" : "action-needed-button"}`}
        onClick={handleImportClick}
      >
        {buttonText[scenarioIndex]}
      </button>
    </div>
  );
}

export default ImportButton;
