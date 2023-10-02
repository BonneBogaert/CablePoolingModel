export function formatNumbers(num, rounded=2) {
    // Round to 2 decimal places
    let roundedNum = parseFloat(num).toFixed(rounded);
    
    // Split the number into its integer and decimal parts
    let [integerPart, decimalPart] = roundedNum.split('.');
    
    // Check if the decimal part is "00". If yes, then return only the integer part.
    if (decimalPart === "00") {
        return integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");  // Return integer part with spaces.
    }
  
    // Add spaces every 3 digits for the integer part
    integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    
    return `${integerPart}.${decimalPart}`;
}

export const computeShare = (value, total) => {
    return 100 * value / total;
};

export const deepEqual = (obj1, obj2) => {
    if (obj1 === obj2) {
      return true;
    }
    
    if (typeof obj1 !== 'object' || obj1 === null || typeof obj2 !== 'object' || obj2 === null) {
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
  