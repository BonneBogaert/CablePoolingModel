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