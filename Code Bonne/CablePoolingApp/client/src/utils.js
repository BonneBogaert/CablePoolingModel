export function formatNumbers(num, rounded = 2) {
  // Round to 2 decimal places
  let roundedNum = parseFloat(num).toFixed(rounded);

  // Split the number into its integer and decimal parts
  let [integerPart, decimalPart] = roundedNum.split(".");

  // Check if the decimal part is "00". If yes, then return only the integer part.
  if (decimalPart === "00") {
    return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " "); // Return integer part with spaces.
  }

  // Add spaces every 3 digits for the integer part
  integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  return `${integerPart}.${decimalPart}`;
}

export const computeShare = (value, total) => {
  return (100 * value) / total;
};

export const deepEqual = (obj1, obj2) => {
  if (obj1 === obj2) {
    return true;
  }

  if (typeof obj1 !== "object" || obj1 === null || typeof obj2 !== "object" || obj2 === null) {
    return false;
  }

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) {
    return false;
  }

  for (let key of keys1) {
    if (!keys2.includes(key) || !deepEqual(obj1[key], obj2[key])) {
      return false;
    }
  }

  return true;
};

export const sumIgnoreNull = (arr) => {
  if (!Array.isArray(arr)) {
    return 0;
  }

  return arr.reduce((acc, val) => {
    if (val !== null) {
      return acc + val;
    }
    return acc;
  }, 0);
};

export function dayOfYearToDate(dayOfYear) {
  // Validate that the input is within the range (1-365)
  if (dayOfYear < 1 || dayOfYear > 365) {
    return "Invalid day of the year";
  }

  // Create a date object representing the first day of the year
  const firstDayOfYear = new Date(new Date().getFullYear(), 0, 1);

  // Calculate the target date by adding (dayOfYear - 1) days to the first day of the year
  firstDayOfYear.setDate(firstDayOfYear.getDate() + (dayOfYear - 1));

  // Get the month and day
  let month = firstDayOfYear.toLocaleString("default", { month: "short" });
  month = month.charAt(0).toUpperCase() + month.slice(1);

  const day = firstDayOfYear.getDate();

  // Format the date into a string like "Jan 25"
  return `${day} ${month}`;
}

export function getColor(index) {
  const colors = [
    "rgba(255, 99, 132, 0.5)", // Red
    "rgba(54, 162, 235, 0.8)", // Blue
    "rgba(255, 206, 86, 0.8)", // Yellow
    "rgba(75, 192, 192, 0.5)", // Green
    "rgba(153, 102, 255, 0.5)", // Purple
    "rgba(255, 159, 64, 0.5)", // Orange
    "rgba(99, 132, 255, 0.5)", // Light Blue
    "rgba(118, 215, 196, 0.5)",
    "rgba(255, 102, 153, 0.5)", // Pink
    "rgba(128, 0, 0, 0.5)", // Maroon
  ];
  return colors[index];
}

export function interpolate(x1, y1, x2, y2, y) {
  return x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
}

export const convertToNull = (value) => {
  if (value === 0 || isNaN(value) || value === undefined || value === "NaN" || typeof value === "string") {
    return null;
  }
  return value;
};

export function calculateRateOfChange(list, powerList) {
  const rateList = [];
  for (let i = 1; i < list.length; i++) {
    rateList.push((list[i] - list[i - 1]) / (powerList[i] - powerList[i - 1]));
  }
  return rateList;
}

export const isNotNullOrUndefined = (value) => value !== null && value !== undefined;

//Key: Take
//Row:{Time: '12:00:00 AM', Solar Generation: '-0.0218', Wind Generation: '141.12', __rowNum__: 1}}
//field: "t"
export const cleanAndExtractData = (jsonData, key) => {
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

// Handler to trigger the file input
export const handleImportClick = () => {
  console.log("Importing model");
  document.getElementById("fileInput").click();
};

// Change style of button depending on solving state
export const getButtonClassName = (isSolving) => {
  switch (isSolving) {
    case 2:
    case 5:
      return "cancel-button";
    case 4:
      return "error-button";
    default:
      return "";
  }
};

//Change text of button depending on solving state
export const getButtonText = (isSolving) => {
  if (typeof isSolving === "string") {
    return isSolving;
  }
  switch (isSolving) {
    case 1:
      return "Solve";
    case 2:
      return "Cancel";
    case 3:
      return "Completed";
    case 4:
      return "Error! Try Again";
    case 5:
      return "Cancelling...";
    default:
      return "Solve";
  }
};

export async function checkInternetConnection() {
  try {
    const response = await fetch("https://www.google.com", { method: "HEAD" });
    return response.ok;
  } catch (error) {
    return false;
  }
}

export const isAValidFloat = (value) => {
  // Check for null or undefined first
  if (value === null || value === undefined) {
    return false;
  }

  // Convert value to a string for consistent processing
  const valueStr = String(value).trim();

  // Return false for empty strings
  if (valueStr === "") {
    return false;
  }

  // Check if value is a valid number using regex
  const regex = /^-?\d*\.?\d+$/; // This regex matches integers and floats, negative or positive
  if (!regex.test(valueStr)) {
    return false;
  }

  // Additional check using parseFloat to catch edge cases like "123abc"
  const parsedValue = parseFloat(valueStr);
  return !isNaN(parsedValue) && isFinite(parsedValue);
};

export function getDataSize(jsonData) {
  const serializedData = JSON.stringify(jsonData);
  let dataSize = new TextEncoder().encode(serializedData).length;

  // Convert to KB or MB for readability
  let sizeStr;
  if (dataSize < 1024) {
    sizeStr = dataSize + " bytes";
  } else if (dataSize < 1024 * 1024) {
    sizeStr = (dataSize / 1024).toFixed(2) + " KB";
  } else {
    sizeStr = (dataSize / (1024 * 1024)).toFixed(2) + " MB";
  }

  return sizeStr;
}
