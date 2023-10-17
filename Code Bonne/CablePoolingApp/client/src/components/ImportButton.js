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
  netConnection,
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
    return Object.values(
      jsonData.reduce((acc, row) => {
        let value;

        if (isCell) {
          // For cell references, directly use the cell as the key.
          //FIXME: doesnt work yet
          value = row[`__EMPTY_${key.charCodeAt(0) - 65}`]; // 'B1' -> 'B' -> 'B'.charCodeAt(0) - 65 = 1
        } else {
          value = row[key];
        }

        if (value) {
          value = parseFloat(value.toString().replace("€", "").replace(",", ".").replace(" ", "").trim());
        } else {
          value = null;
        }

        if (!acc[row[field]]) {
          acc[row[field]] = [];
        }

        acc[row[field]].push(value);

        return acc;
      }, {})
    ).flat();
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

      //check if any is null
      if (
        price_i_charge === null ||
        price_i_discharge === null ||
        price_c === null ||
        volume_c === null ||
        solar_generation === null ||
        wind_generation === null
      ) {
        newbuttonText[scenarioIndex] = "Error!";
        return;
      }

      const renewable_generation = calculateRenewables(
        inputValuesList[scenarioIndex].windSolarChecked,
        netConnection,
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
      newInputValuesList[scenarioIndex] = {
        ...newInputValuesList[scenarioIndex],
        dataset: {
          timesteps: timestepsList,
          price_i_charge: price_i_charge_new,
          price_i_discharge: price_i_discharge_new,
          price_c: price_c_new,
          volume_c: volume_c_new,
          solar_generation: solar_generation,
          wind_generation: wind_generation,
          renewable_generation: renewable_generation,
          weekly_intervals_int: weeklyIntervalsData,
        },
      };
      setInputValuesList(newInputValuesList);

      const newIsModelImported = [...isModelImported];
      newIsModelImported[scenarioIndex] = true;
      setIsModelImported(newIsModelImported);

      console.log("successfully imported model");
      newbuttonText[scenarioIndex] = file.name;
    } catch (e) {
      console.error("Error reading file:", e);
      newbuttonText[scenarioIndex] = "Error!";
    }
    setButtonText(newbuttonText);
    event.target.value = null;
  };

  return (
    <div className="button-container">
      <label className="button-label">Dataset</label>
      <input type="file" id="fileInput" style={{ display: "none" }} accept=".xlsx,.csv" onChange={handleFileChange} />
      <button className={`button ${buttonText[scenarioIndex] !== importText ? "" : "action-needed-button"}`} onClick={handleImportClick}>
        {buttonText[scenarioIndex]}
      </button>
    </div>
  );
}

export default ImportButton;
