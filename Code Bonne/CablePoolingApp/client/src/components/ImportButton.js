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
}) {
  // Handler to trigger the file input
  const handleImportClick = () => {
    console.log("Importing model");
    document.getElementById("fileInput").click();
  };

  const cleanAndExtractData = (jsonData, field, key, isCell = false) => {
    if (!jsonData || jsonData.length === 0) {
      return null;
    }

    const result = jsonData.reduce((acc, row) => {
      let value = null;

      if (isCell) {
        // For cell references, directly use the cell as the key.
        // FIXME: doesn't work yet
        value = row[`__EMPTY_${key.charCodeAt(0) - 65}`]; // 'B1' -> 'B' -> 'B'.charCodeAt(0) - 65 = 1
      } else {
        if (row.hasOwnProperty(key)) {
          value = row[key];
        }
      }

      if (value !== null && value !== undefined) {
        value = parseFloat(value.toString().replace("€", "").replace(",", ".").replace(" ", "").trim());

        if (!acc[row[field]]) {
          acc[row[field]] = [];
        }
        acc[row[field]].push(value);
      }

      return acc;
    }, {});

    // Check if there's data in the result
    const values = Object.values(result).flat();
    if (values.length > 0) {
      return values;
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
      const price_i_charge = cleanAndExtractData(jsonData, "t", "Take", false);
      const price_i_discharge = cleanAndExtractData(jsonData, "t", "Feed", false);

      const price_c = cleanAndExtractData(jsonData, "t", "Price C", false);
      const volume_c = cleanAndExtractData(jsonData, "t", "Volume C", false);

      const solar_generation = cleanAndExtractData(jsonData, "t", "Solar Generation", false);
      const wind_generation = cleanAndExtractData(jsonData, "t", "Wind Generation", false);

      const weeklyIntervalsData = [];
      const quartersInWeek = 672;
      for (let i = 0; i < timestepsList.length; i += quartersInWeek) {
        weeklyIntervalsData.push(timestepsList.slice(i, i + quartersInWeek));
      }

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

      newInputValuesList[scenarioIndex] = {
        ...newInputValuesList[scenarioIndex],
        dataset: updatedDataset,
      };

      setInputValuesList(newInputValuesList);

      console.log("newInputValuesList", newInputValuesList);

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
