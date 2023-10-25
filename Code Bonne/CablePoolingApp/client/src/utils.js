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
    "rgba(192, 192, 75, 0.5)", // Light Green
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
