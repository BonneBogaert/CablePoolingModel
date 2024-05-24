import Annotation from "chartjs-plugin-annotation";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { localization } from "../localization/localization";
import { calculateRateOfChange, dayOfYearToDate, formatNumbers, getColor, interpolate, isNotNullOrUndefined } from "../utils";

import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from "chart.js";

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
  LineController,
  LineElement,
  PointElement,
  Filler,
  ChartDataLabels,
  Annotation
);
ChartJS.defaults.font.family = '"Roboto", sans-serif'; // Set Roboto as the default font for all charts

function calculateFontSize(chartContainer) {
  const baseSize = 18; // Base font size at a standard width (e.g., 1024px)
  return (chartContainer.offsetWidth / 1024) * baseSize; // Calculate the scaled font size
}

function calculateTitleFontSize(chartContainer) {
  const baseTitleFontSize = 28; // Base font size for titles
  return (chartContainer.offsetWidth / 1024) * baseTitleFontSize; // Adjusts the title size relative to the width of the container
}

class GraphService {
  // A function to update global ChartJS font sizes
  static updateChartJSFontSize() {
    const chartContainer = document.querySelector(".graph-content"); // Replace with your actual chart container selector
    if (chartContainer) {
      const fontSize = calculateFontSize(chartContainer);
      ChartJS.defaults.font.size = fontSize;

      ChartJS.defaults.plugins.datalabels.font.size = fontSize;

      const titleFontSize = calculateTitleFontSize(chartContainer);
      ChartJS.defaults.plugins.title.font.size = titleFontSize;
    }
  }

  // Method to get the configuration for the KWMax Bar Chart
  static ChargePeakBarChart(calculatedTransportCosts) {
    if (![calculatedTransportCosts].every(isNotNullOrUndefined) || Object.keys(calculatedTransportCosts).length === 0) {
      return null;
    }
    // if (calculatedTransportCosts.transportCostType === 'week'){
    // const tCType = Object.keys(calculatedTransportCosts)
    //   .filter(
    //     (taskID) => Array.isArray(calculatedTransportCosts[taskID].transportCostType) && calculatedTransportCosts[taskID].transportCostType > 0)
    //   .map((taskID) => {
    //     const transportCostType = calculatedTransportCosts[taskID].transportCostType;
    //     return {
    //       transportCostType: transportCostType
    //     }
    //   })
    // if (tCType.transportCostType === 'week') {
      const allDatasets = Object.keys(calculatedTransportCosts)
        .filter(
          (taskID) => Array.isArray(calculatedTransportCosts[taskID].Charge_peak_week) && calculatedTransportCosts[taskID].Charge_peak_week.length > 0)
        .map((taskID, index) => {
          const charge_peak_week_temp = calculatedTransportCosts[taskID].Charge_peak_week;
          const cappedArray = charge_peak_week_temp.slice(0, 52);
          const label = calculatedTransportCosts[taskID].graphLabel;
          return {
            label: label,
            data: cappedArray,
            backgroundColor: getColor(index),
          };
        });

      allDatasets.sort((a, b) => {
        const sumA = a.data.reduce((acc, curr) => acc + curr, 0);
        const sumB = b.data.reduce((acc, curr) => acc + curr, 0);
        return sumA - sumB;
      });

      // Check if allDatasets is empty
      if (allDatasets.length === 0) {
        return null;
      }

      return {
        type: "bar",
        data: {
          labels: Array.from({ length: 52 }, (_, i) => i + 1), // Assume 52 weeks in a year
          datasets: allDatasets,
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              title: {
                display: true,
                text: localization.chargePeakaxis, // Set the y-axis label here
                align: "end",
              },
              ticks: {
                callback: function (value) {
                  return formatNumbers(value / 1000); // No need for '€' prefix here, since it's set as y-axis label
                },
              },
              beginAtZero: true,
            },
            x: {
              title: {
                display: true,
                text: localization.weeks, // Set the x-axis label here
                align: "end",
              },
              ticks: {
                maxRotation: 0, // Prevents ticks from rotating
                minRotation: 0, // Prevents ticks from rotating
              },
            },
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
            },
            title: {
              display: true,
              text: localization.chargePeakTitle_week,
              font: {
                weight: "bold",
              },
            },
            datalabels: {
              display: false,
            },
          },
        },
      };
    // }
    // if (calculatedTransportCosts.transportCostType === 'month') {
    //   const allDatasets = Object.keys(calculatedTransportCosts)
    //     .filter(
    //       (taskID) => Array.isArray(calculatedTransportCosts[taskID].Charge_peak_month) && calculatedTransportCosts[taskID].Charge_peak_month.length > 0)
    //     .map((taskID, index) => {
    //       const charge_peak_month_temp = calculatedTransportCosts[taskID].Charge_peak_month;
    //       const cappedArray = charge_peak_month_temp.slice(0, 12);
    //       const label = calculatedTransportCosts[taskID].graphLabel;
    //       return {
    //         label: label,
    //         data: cappedArray,
    //         backgroundColor: getColor(index),
    //       };
    //     });

    //   allDatasets.sort((a, b) => {
    //     const sumA = a.data.reduce((acc, curr) => acc + curr, 0);
    //     const sumB = b.data.reduce((acc, curr) => acc + curr, 0);
    //     return sumA - sumB;
    //   });

    //   // Check if allDatasets is empty
    //   if (allDatasets.length === 0) {
    //     return null;
    //   }

    //   return {
    //     type: "bar",
    //     data: {
    //       labels: Array.from({ length: 12 }, (_, i) => i + 1), // Assume 12 months in a year
    //       datasets: allDatasets,
    //     },
    //     options: {
    //       responsive: true,
    //       maintainAspectRatio: false,
    //       scales: {
    //         y: {
    //           title: {
    //             display: true,
    //             text: localization.chargePeakaxis, // Set the y-axis label here
    //             align: "end",
    //           },
    //           ticks: {
    //             callback: function (value) {
    //               return formatNumbers(value / 1000); // No need for '€' prefix here, since it's set as y-axis label
    //             },
    //           },
    //           beginAtZero: true,
    //         },
    //         x: {
    //           title: {
    //             display: true,
    //             text: localization.months, // Set the x-axis label here
    //             align: "end",
    //           },
    //           ticks: {
    //             maxRotation: 0, // Prevents ticks from rotating
    //             minRotation: 0, // Prevents ticks from rotating
    //           },
    //         },
    //       },
    //       plugins: {
    //         legend: {
    //           display: true,
    //           position: "top",
    //         },
    //         title: {
    //           display: true,
    //           text: localization.chargePeakTitle_month,
    //           font: {
    //             weight: "bold",
    //           },
    //         },
    //         datalabels: {
    //           display: false,
    //         },
    //       },
    //     },
    //   };
    // }
  }

  static PriceIchargeChart(priceICharge, priceIDischarge, day) {
    if (![priceICharge, priceIDischarge].every(isNotNullOrUndefined)) {
      return null;
    }
    const firstDayDataCharge = priceICharge.slice(96 * (day - 1), 96 * day);
    const firstDayDataDischarge = priceIDischarge.slice(96 * (day - 1), 96 * day);

    return {
      type: "bar",
      data: {
        labels: firstDayDataCharge.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: [
          {
            // First dataset (Charge)
            label: localization.imbalanceLabel1,
            data: firstDayDataCharge,
            backgroundColor: getColor(1), // You might want to adjust colors so that they don't overlap
          },
          {
            // Second dataset (Discharge)
            label: localization.imbalanceLabel2,
            data: firstDayDataDischarge,
            backgroundColor: getColor(2), // Use a different color for distinction
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            title: {
              display: true,
              text: "EUR/MWh", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.imbalanceTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static CongestionChart(priceC, volumeC, day) {
    if (![priceC, volumeC].every(isNotNullOrUndefined)) {
      return null;
    }
    const dayPriceC = priceC.slice(96 * (day - 1), 96 * day);
    const dayVolumeC = volumeC.slice(96 * (day - 1), 96 * day);

    const filteredDayPriceC = dayPriceC.filter((_, index) => index % 4 === 0);
    const filteredDayVolumeC = dayVolumeC.filter((_, index) => index % 4 === 0);

    return {
      type: "bar",
      data: {
        labels: filteredDayPriceC.map((_, index) => `${index}`), // Now, every value represents an hour

        datasets: [
          {
            // First dataset (Price)
            label: localization.congestionLabel1,
            data: filteredDayPriceC,
            backgroundColor: getColor(5),
            yAxisID: "yLeft",
          },
          {
            // Second dataset (Volume)
            label: localization.congestionLabel2,
            data: filteredDayVolumeC,
            backgroundColor: getColor(6),
            yAxisID: "yRight",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          yLeft: {
            type: "linear",
            display: true,
            position: "left",
            title: {
              display: true,
              text: "EUR/MWh",
              align: "end",
            },
          },
          yRight: {
            type: "linear",
            display: true,
            position: "right",
            title: {
              display: true,
              text: "MW",
              align: "end",
            },
            grid: {
              drawOnChartArea: false,
            },
          },
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.congestionTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static RenGenChart(RenGen, solarGen, windgen, windSolarChecked, day) {
    if (![RenGen, windSolarChecked].every(isNotNullOrUndefined)) {
      return null;
    }
    const firstDayRenGen = RenGen.slice(96 * (day - 1), 96 * day);

    const datasetsGraph = [
      {
        // First dataset (Charge)
        label: localization.total,
        data: firstDayRenGen,
        borderColor: getColor(3), // Color of the line
        backgroundColor: getColor(3), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 0, // Hide the points
      },
    ];

    if (windSolarChecked[0] && windgen !== null) {
      const firstDayWindGen = windgen.slice(96 * (day - 1), 96 * day);
      datasetsGraph.push({
        // First dataset (Charge)
        label: localization.WindCheckbox,
        data: firstDayWindGen,
        borderColor: getColor(5), // Color of the line
        backgroundColor: getColor(5), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 0, // Hide the points
      });
    }
    if (windSolarChecked[1] && solarGen !== null) {
      const firstDaySolarGen = solarGen.slice(96 * (day - 1), 96 * day);

      datasetsGraph.push({
        // First dataset (Charge)
        label: localization.SolarCheckbox,
        data: firstDaySolarGen,
        borderColor: getColor(4), // Color of the line
        backgroundColor: getColor(4), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 0, // Hide the points
      });
    }

    return {
      type: "line",
      data: {
        labels: firstDayRenGen.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: datasetsGraph,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            title: {
              display: true,
              text: "MW", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.renGenTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static SoCChart(soc, nettoCharging, nettoDischarging, day) {
    if (![soc, nettoCharging].every(isNotNullOrUndefined)) {
      return null;
    }
    const daySoc = soc.slice(96 * (day - 1), 96 * day);
    //const dayNettoCharging = nettoCharging.slice(96 * (day - 1), 96 * day);
    //const dayNettoDischarging = nettoDischarging.slice(96 * (day - 1), 96 * day);

    const datasetsSOC = [
      {
        // First dataset (Charge)
        label: localization.socLabel,
        data: daySoc,
        borderColor: getColor(7), // Color of the line
        backgroundColor: getColor(7), // Fill color beneath the line
        fill: true, // Ensure the area below the line is filled
        pointRadius: 2, // Hide the points
        //yAxisID: "yLeft",
      },
    ];

    /*const chargingSOC = {
      // First dataset (Charge)
      label: "charging",
      data: dayNettoCharging,
      borderColor: getColor(5), // Color of the line
      backgroundColor: getColor(5), // Fill color beneath the line
      fill: false, // Ensure the area below the line is filled
      pointRadius: 2, // Hide the points
      //yAxisID: "yRight",
      hidden: true,
    };
    datasetsSOC.push(chargingSOC);

    const dischargingSOC = {
      // First dataset (Charge)
      label: "discharging",
      data: dayNettoDischarging,
      borderColor: getColor(5), // Color of the line
      backgroundColor: getColor(5), // Fill color beneath the line
      fill: false, // Ensure the area below the line is filled
      pointRadius: 2, // Hide the points
      //yAxisID: "yRight",
      hidden: true,
    };
    datasetsSOC.push(dischargingSOC);*/

    return {
      type: "line",
      data: {
        labels: daySoc.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: datasetsSOC,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            type: "linear",
            display: true,
            //position: "left",
            title: {
              display: true,
              text: "MWh", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
            beginAtZero: true,
          },
          /*yRight: {
            //set max two times, the max value of the lsit
            max: Math.max(...dayNettoCharging) * 2,
            min: Math.min(...dayNettoDischarging) * 2,
            position: "right",
            title: {
              display: true,
              text: "MW",
              align: "end",
            },
            grid: {
              drawOnChartArea: false,
            },
          },*/
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.socTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static ChargingChart(charging, disCharging, day, label) {
    if (![charging, disCharging].every(isNotNullOrUndefined)) {
      return null;
    }

    const daycharging = charging.slice(96 * (day - 1), 96 * day);
    const daydisCharging = disCharging.slice(96 * (day - 1), 96 * day);

    return {
      type: "bar",
      data: {
        labels: daycharging.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: [
          {
            // First dataset (Charge)
            label: localization.MarketresultsCharging,
            data: daycharging,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
          {
            // First dataset (Charge)
            label: localization.MarketresultsDischarging,
            data: daydisCharging,
            borderColor: getColor(6), // Color of the line
            backgroundColor: getColor(6), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            title: {
              display: true,
              text: "MW", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.MarketResultsTitlePre + label + localization.MarketResultsTitlePost,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static chargingGridRenewableChart(gridcharge, rencharge, curtailment, rengen, solarGen, windSolarChecked, day) {
    if (![gridcharge, rencharge, rengen].every(isNotNullOrUndefined)) {
      return null;
    }

    const dayGrid = gridcharge.slice(96 * (day - 1), 96 * day);
    const dayRen = rencharge.slice(96 * (day - 1), 96 * day);
    const dayRenGen = rengen.slice(96 * (day - 1), 96 * day);

    const datasetsGraph = [
      {
        label: "Charging grid",
        data: dayGrid,
        borderColor: getColor(1), // Color of the line
        backgroundColor: getColor(1), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 2, // Hide the points
      },
      {
        label: "Charging renewables",
        data: dayRen,
        borderColor: getColor(3), // Color of the line
        backgroundColor: getColor(3), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 2, // Hide the points
      },
      {
        label: localization.renewableGeneration,
        data: dayRenGen,
        borderColor: getColor(2), // Color of the line
        backgroundColor: getColor(2), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 2, // Hide the points
      },
    ];

    if (curtailment !== null) {
      const dayCurtail = curtailment.slice(96 * (day - 1), 96 * day);

      if (dayCurtail.some((value) => value !== null && value !== undefined && value !== 0)) {
        datasetsGraph.push({
          label: "Curtailment",
          data: dayCurtail.map((value) => {
            return value !== 0 ? value : null;
          }), // Filter out null or undefined or 0 values
          borderColor: getColor(0), // Color of the line
          backgroundColor: getColor(0), // Fill color beneath the line
          fill: false, // Ensure the area below the line is filled
          pointRadius: 4, // Hide the points
        });

        if (windSolarChecked[0] && windSolarChecked[1]) {
          const daySolarGen = solarGen.slice(96 * (day - 1), 96 * day);

          datasetsGraph.push({
            label: "Solar gen",
            data: daySolarGen,
            borderColor: getColor(9), // Color of the line
            backgroundColor: getColor(9), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          });
        }
      }
    }

    return {
      type: "line",
      data: {
        labels: dayGrid.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: datasetsGraph,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            title: {
              display: true,
              text: "MW", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            title: {
              display: true,
              text: "Hours", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + ": Comparison charging source per PTU",
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static revenueProfitChart(revenue, profit, day) {
    if (![revenue, profit].every(isNotNullOrUndefined)) {
      return null;
    }
    const dayRev = revenue.slice(96 * (day - 1), 96 * day);
    const dayProf = profit.slice(96 * (day - 1), 96 * day);

    return {
      type: "line",
      data: {
        labels: dayRev.map((_, index) => {
          if (index % 4 === 0) {
            // for every 4th item
            return `${index / 4}`; // return the hour, e.g., "1:00", "2:00", ...
          }
          return ""; // for other items, return an empty string so no label is shown
        }),
        datasets: [
          {
            // First dataset (Charge)
            label: localization.revenue,
            data: dayRev,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          },
          {
            // First dataset (Charge)
            label: localization.profit,
            data: dayProf,
            borderColor: getColor(4), // Color of the line
            backgroundColor: getColor(4), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            title: {
              display: true,
              text: "EUR", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return formatNumbers(value); // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            title: {
              display: true,
              text: localization.hours, // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: dayOfYearToDate(day) + localization.revenueProfitTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  // Method to get the configuration for the revenue Bar Chart
  static CumulAndRegularRevenueChart(revenueCumul, revenueRegular, transportCostType) {
    if (![revenueCumul, revenueRegular].every(isNotNullOrUndefined)) {
      return null;
    }
    if (transportCostType === 'week') {
      return {
        type: "Bar",
        data: {
          labels: revenueCumul.map((_, index) => `${index + 1}`),
          datasets: [
            {
              label: localization.cumulRevenueMW,
              data: revenueCumul,
              backgroundColor: getColor(1),
            },
            {
              label: localization.revenueMW,
              data: revenueRegular,
              backgroundColor: getColor(2), // Assuming getColor function can handle different indexes
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              title: {
                display: true,
                text: localization.revenueMWCompUnit, // Set the y-axis label here
                align: "end",
              },
              ticks: {
                callback: function (value) {
                  return formatNumbers(value / 1000); // No need for '€' prefix here, since it's set as y-axis label
                },
              },
            },
            x: {
              title: {
                display: true,
                text: localization.weeks, // Set the x-axis label here
                align: "end",
              },
              grid: {
                drawOnChartArea: false, // this will ensure the vertical lines are not drawn
              },
              ticks: {
                maxRotation: 0, // Prevents ticks from rotating
                minRotation: 0, // Prevents ticks from rotating
              },
            },
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
            },
            title: {
              display: true,
              text: localization.revenueTitle_week,
              font: {
                weight: "bold",
              },
            },
            datalabels: {
              display: false,
            },
          },
        },
      };
    }
    if (transportCostType === 'month') {
      return {
        type: "Bar",
        data: {
          labels: revenueCumul.map((_, index) => `${index + 1}`),
          datasets: [
            {
              label: localization.cumulRevenueMW,
              data: revenueCumul,
              backgroundColor: getColor(1),
            },
            {
              label: localization.revenueMW,
              data: revenueRegular,
              backgroundColor: getColor(2), // Assuming getColor function can handle different indexes
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              title: {
                display: true,
                text: localization.revenueMWCompUnit, // Set the y-axis label here
                align: "end",
              },
              ticks: {
                callback: function (value) {
                  return formatNumbers(value / 1000); // No need for '€' prefix here, since it's set as y-axis label
                },
              },
            },
            x: {
              title: {
                display: true,
                text: localization.months, // Set the x-axis label here
                align: "end",
              },
              grid: {
                drawOnChartArea: false, // this will ensure the vertical lines are not drawn
              },
              ticks: {
                maxRotation: 0, // Prevents ticks from rotating
                minRotation: 0, // Prevents ticks from rotating
              },
            },
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
            },
            title: {
              display: true,
              text: localization.revenueTitle_month,
              font: {
                weight: "bold",
              },
            },
            datalabels: {
              display: false,
            },
          },
        },
      };
    }
  }

  static RevenuePowerMarkets(revI, revC, powI, powC) {
    if (![revI, revC, powI, powC].every(isNotNullOrUndefined)) {
      return null;
    }
    return {
      data: {
        labels: [localization.revenueImbalance, localization.revenueCongestion, localization.powerImbalance, localization.powerCongestion],
        datasets: [
          {
            data: [revI[1], revC[1], powI[1], powC[1]], // Only the percentages
            backgroundColor: [getColor(0), getColor(0), getColor(1), getColor(1)], // Colors based on getColor
            datalabels: {
              align: "end",
              anchor: "end",
              formatter: function (value, context) {
                const index = context.dataIndex;
                let unit = index < 2 ? "€" : "MW";
                let actualValue = [revI[0], revC[0], powI[0], powC[0]][index];
                actualValue = formatNumbers(parseFloat(actualValue)); // Rounding to 1 decimal place
                return `${unit} ${actualValue}`;
              },
              font: {
                weight: "bold", // Add this line to make text bold
              },
            },
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            max: 110,
            ticks: {
              callback: function (value) {
                if (value <= 100) {
                  return `${value} %`; // Only label up to 100%
                }
              },
            },
          },
          x: {
            title: {
              display: false,
            },
          },
        },
        plugins: {
          legend: {
            display: false,
          },
          datalabels: {
            // Config for datalabels
          },
          title: {
            display: true,
            text: localization.revenuePowerTitle,
            font: {
              weight: "bold",
            },
          },
        },
      },
    };
  }

  static RevenuePercentRelation(revenueList, profitList, revenueList_notc, xAxisList, intersectionSelector, state) {
    if (![revenueList, profitList, revenueList_notc, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let annotations = [];

    const maxRevenue = Math.max(...revenueList);

    const computePercent = (list, base) => list.map((value) => (value / base) * 100);
    const revenuePercent = computePercent(revenueList, maxRevenue);
    const profitPercent = computePercent(profitList, maxRevenue);
    const revenueNotcPercent = computePercent(revenueList_notc, maxRevenue);

    let unit = "";
    let intersectionX_temp = null;
    if (state === 1) {
      unit = "MW";

      for (let i = 0; i < revenueNotcPercent.length - 1; i++) {
        if (
          (revenueNotcPercent[i] < intersectionSelector && revenueNotcPercent[i + 1] > intersectionSelector) ||
          (revenueNotcPercent[i] > intersectionSelector && revenueNotcPercent[i + 1] < intersectionSelector)
        ) {
          intersectionX_temp = parseInt(
            interpolate(xAxisList[i], revenueNotcPercent[i], xAxisList[i + 1], revenueNotcPercent[i + 1], intersectionSelector)
          );
          break;
        }
      }

      annotations.push({
        type: "line",
        mode: "horizontal",
        scaleID: "y",
        value: intersectionSelector, // Place the line at 90%
        borderColor: "black",
        borderWidth: 1, // Make the line thicker
      });
    } else if (state === 2) {
      unit = "MWh";
    }

    // Create combined datasets
    const createCombinedSet = (xAxisList, dataList) => xAxisList.map((x, index) => ({ x, y: dataList[index] }));
    const combinedRevenue = createCombinedSet(xAxisList, revenuePercent);
    const combinedProfit = createCombinedSet(xAxisList, profitPercent);
    const combinedRevenueNotc = createCombinedSet(xAxisList, revenueNotcPercent);

    // Initialize data and annotations arrays
    let data = [
      {
        // First dataset (Charge)
        label: localization.revenueMW,
        data: combinedRevenue,
        borderColor: getColor(2), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
      {
        // First dataset (Charge)
        label: localization.profitMW,
        data: combinedProfit,
        borderColor: getColor(0), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
      {
        // First dataset (Charge)
        label: localization.revenueTCMW,
        data: combinedRevenueNotc,
        borderColor: getColor(7), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
    ];

    // Only include Intersection and Box annotations if intersectionX_temp is not null
    if (intersectionX_temp !== null) {
      // Add the dataset for Intersection
      data.push({
        type: "scatter",
        label: "IntersectionX",
        data: [{ x: intersectionX_temp, y: intersectionSelector }],
        borderColor: "black",
        backgroundColor: "black",
        pointRadius: 3,
        pointHoverRadius: 6,
        showLine: false,
        display: true,
      });

      // Add Box annotation
      annotations.push({
        type: "box",
        xScaleID: "x",
        yScaleID: "y",
        xMin: intersectionX_temp,
        xMax: intersectionX_temp + 0.1,
        yMin: 0,
        yMax: intersectionSelector,
        borderColor: "black",
        borderWidth: 1,
        borderDash: [2, 2],
      });
    }

    return {
      RevenuePercentRelationConfig: {
        type: "line",
        data: {
          labels: xAxisList,
          datasets: data,
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              max: 110,
              ticks: {
                stepSize: 10,
                callback: function (value) {
                  if (value <= 100) {
                    return `${value} %`; // Only label up to 100%
                  }
                },
              },
            },
            x: {
              type: "linear",
              title: {
                display: true,
                text: localization.installedBattery + unit + ")", // Set the x-axis label here
                align: "end",
              },
              grid: {
                drawOnChartArea: false, // this will ensure the vertical lines are not drawn
              },
              ticks: {
                maxRotation: 0, // Prevents ticks from rotating
                minRotation: 0, // Prevents ticks from rotating
                autoSkip: false, // Disable auto-skipping
                callback: function (value) {
                  return value; // Always label the x-axis values in newPowerList
                },
              },
            },
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
              labels: {
                filter: function (item, chart) {
                  return item.text !== "IntersectionX";
                },
              },
            },
            title: {
              display: true,
              text: localization.relativeRevenueMW,
              font: {
                weight: "bold",
              },
              position: "top",
            },
            datalabels: {
              display: false,
            },
            annotation: {
              drawTime: "beforeDatasetsDraw",
              annotations: annotations,
            },
          },
        },
      },
      intersectionX_temp: intersectionX_temp,
    };
  }

  static RevenueRelation(revenueList, profitList, revenueList_notc, xAxisList, intersectionX, state) {
    if (![revenueList, profitList, revenueList_notc, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    let intersectionY = null;
    if (intersectionX) {
      for (let i = 0; i < xAxisList.length - 1; i++) {
        if (xAxisList[i] <= intersectionX && xAxisList[i + 1] >= intersectionX) {
          // Simple linear interpolation to find y-value
          intersectionY =
            revenueList_notc[i] +
            (revenueList_notc[i + 1] - revenueList_notc[i]) * ((intersectionX - xAxisList[i]) / (xAxisList[i + 1] - xAxisList[i]));
          break;
        }
      }
    }

    let datasets = [
      {
        // First dataset (Charge)
        label: localization.revenueMW,
        data: revenueList,
        borderColor: getColor(2), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
      {
        // First dataset (Charge)
        label: localization.profitMW,
        data: profitList,
        borderColor: getColor(0), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
      {
        // First dataset (Charge)
        label: localization.revenueTCMW,
        data: revenueList_notc,
        borderColor: getColor(7), // Color of the line
        backgroundColor: "rgba(255,255,255,1)",
        fill: false, // Ensure the area below the line is filled
        pointRadius: 4,
        pointHoverRadius: 7,
        skipNull: true,
      },
    ];

    let annotations = [];

    if (intersectionY !== null) {
      // Step 2: Add dataset for IntersectionY
      datasets.push({
        type: "scatter",
        label: "IntersectionY",
        data: [{ x: intersectionX, y: intersectionY }],
        borderColor: "black",
        backgroundColor: "black",
        pointRadius: 3,
        pointHoverRadius: 6,
        showLine: false,
        display: true,
      });

      // Step 3: Add Vertical Line and Dotted Line annotations
      annotations.push(
        {
          type: "line",
          mode: "vertical",
          scaleID: "x",
          value: intersectionX,
          borderColor: "black",
          borderWidth: 1,
        },
        {
          type: "line",
          mode: "horizontal",
          scaleID: "y",
          value: intersectionY,
          borderColor: "black",
          borderWidth: 1,
          borderDash: [2, 2],
        }
      );
    }

    return {
      RevenueRelationConfig: {
        type: "line",
        data: {
          labels: xAxisList,
          datasets: datasets,
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              min: 0,
              title: {
                display: true,
                text: localization.revenueMWCompUnit,
                align: "end",
              },
              ticks: {
                callback: function (value) {
                  return value / 1000; // Only label up to 100%
                },
              },
            },
            x: {
              type: "linear",
              title: {
                display: true,
                text: localization.installedBattery + unit + ")", // Set the x-axis label here
                align: "end",
              },
              grid: {
                drawOnChartArea: false, // this will ensure the vertical lines are not drawn
              },
              ticks: {
                maxRotation: 0, // Prevents ticks from rotating
                minRotation: 0, // Prevents ticks from rotating
                autoSkip: false, // Disable auto-skipping
                callback: function (value) {
                  return value; // Always label the x-axis values in newPowerList
                },
              },
            },
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
              labels: {
                filter: function (item, chart) {
                  return item.text !== "IntersectionY";
                },
              },
            },
            title: {
              display: true,
              text: localization.relativeRevenueMW,
              font: {
                weight: "bold",
              },
              position: "top",
            },
            datalabels: {
              display: false,
            },
            annotation: {
              drawTime: "beforeDatasetsDraw",
              annotations: annotations,
            },
          },
        },
      },
      intersectionY_temp: intersectionY,
    };
  }

  static AbsolutePrice(revenueList, profitList, sortedRevenueListMinusTransport, xAxisList, state) {
    if (![revenueList, profitList, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    return {
      type: "line",
      data: {
        labels: xAxisList,
        datasets: [
          {
            // First dataset (Charge)
            label: localization.revenue,
            data: revenueList,
            borderColor: getColor(2), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: localization.profit,
            data: profitList,
            borderColor: getColor(0), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: localization.revenueTC,
            data: sortedRevenueListMinusTransport,
            borderColor: getColor(7), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: localization.revenueCompUnit, // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return formatNumbers(value / 1000);
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false, // Disable auto-skipping
              callback: function (value) {
                //check if value is in powerList
                return value; // Always label the x-axis values in newPowerList
              },
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: localization.absRevenueTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static RateOfChangePrice(revenueList, profitList, sortedRevenueListMinusTransport, xAxisList, state) {
    if (![revenueList, profitList, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    // Calculate rate of change for revenue and profit
    const revenueRateList = calculateRateOfChange(revenueList, xAxisList);
    const profitRateList = calculateRateOfChange(profitList, xAxisList);
    const sortedRevenueListMinusTransportRate = calculateRateOfChange(sortedRevenueListMinusTransport, xAxisList);

    // Removing the first element from powerList to align with revenueRateList and profitRateList
    const newxAxisList = xAxisList.slice(1);

    return {
      type: "bar",
      data: {
        labels: newxAxisList,
        datasets: [
          {
            label: localization.ROCRevenue,
            data: revenueRateList,
            borderColor: getColor(2),
            backgroundColor: getColor(2),
            fill: false,
            pointRadius: 4,
          },
          {
            label: localization.ROCProfit,
            data: profitRateList,
            borderColor: getColor(0),
            backgroundColor: getColor(0),
            fill: false,
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: localization.ROCTC,
            data: sortedRevenueListMinusTransportRate,
            borderColor: getColor(7), // Color of the line
            backgroundColor: getColor(7),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: localization.ROCUnit,
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return formatNumbers(value / 1000); // Only label up to 100%
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false, // Disable auto-skipping
              callback: function (value) {
                return value; // Always label the x-axis values in newPowerList
              },
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: localization.ROCTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static YearlyPeakRelation(peak, xAxisList, state) {
    if (![peak, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    return {
      type: "line",
      data: {
        labels: xAxisList,
        datasets: [
          {
            // First dataset (Charge)
            label: localization.chargepeakMW,
            data: peak,
            borderColor: getColor(5), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,

            datalabels: {
              align: "end",
              anchor: "end",
              formatter: function (value, context) {
                const index = context.dataIndex;
                const percentage = formatNumbers((100 * peak[index]) / xAxisList[index]);
                return `${percentage} %`;
              },
              font: {
                weight: "bold", // Add this line to make text bold
              },
            },
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: localization.chargepeakMW, // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false, // Disable auto-skipping
              callback: function (value) {
                return value; // Always label the x-axis values in newPowerList
              },
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: localization.yearlyPeakTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: true,
          },
        },
      },
    };
  }

  static ShareTCRelation(shareTC, xAxisList, state) {
    if (![shareTC, xAxisList].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    return {
      type: "line",
      data: {
        labels: xAxisList,
        datasets: [
          {
            // First dataset (Charge)
            label: localization.shareTCLabel,
            data: shareTC,
            borderColor: getColor(8), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            max: 110,
            ticks: {
              stepSize: 10,
              callback: function (value) {
                if (value <= 100) {
                  return `${value} %`; // Only label up to 100%
                }
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false, // Disable auto-skipping
              callback: function (value) {
                return value; // Always label the x-axis values in newPowerList
              },
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: localization.shareTCTitle,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  static CyclesGraph(cycles, lifetime, xAxisList, state) {
    if (![cycles, xAxisList, lifetime].every(isNotNullOrUndefined)) {
      return null;
    }

    let unit = "";
    if (state === 1) {
      unit = "MW";
    } else if (state === 2) {
      unit = "MWh";
    }

    return {
      type: "line",
      data: {
        labels: xAxisList,
        datasets: [
          {
            // First dataset (Charge)
            label: localization.cyclesGraph,
            data: cycles,
            borderColor: getColor(1), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
            yAxisID: "yLeft",
          },
          {
            // First dataset (Charge)
            label: localization.lifetimeGraph,
            data: lifetime,
            borderColor: getColor(3), // Color of the line
            backgroundColor: "rgba(255,255,255,1)",
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
            yAxisID: "yRight",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          yLeft: {
            type: "linear",
            display: true,
            position: "left",
            ticks: {
              callback: function (value) {
                return value;
              },
            },
          },
          yRight: {
            min: 0,
            type: "linear",
            display: true,
            position: "right",
            title: {
              display: true,
              text: localization.years,
              align: "end",
            },
            grid: {
              drawOnChartArea: false,
            },
            ticks: {
              callback: function (value) {
                return value;
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")", // Set the x-axis label here
              align: "end",
            },
            grid: {
              drawOnChartArea: false, // this will ensure the vertical lines are not drawn
            },
            ticks: {
              maxRotation: 0, // Prevents ticks from rotating
              minRotation: 0, // Prevents ticks from rotating
              autoSkip: false, // Disable auto-skipping
              callback: function (value) {
                return value; // Always label the x-axis values in newPowerList
              },
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: localization.cyclesAndLifetime,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }

  //-----------dataset graph----------------
  static generateLineConfig(dataDict, xAxisList, state, title, yAxisLabel) {
    if (typeof dataDict !== "object" || !Array.isArray(xAxisList)) {
      return null;
    }

    let unit = state === 1 ? "MW" : "MWh";

    // Create datasets from the data dictionary
    const createDataset = (label, dataList, colorIndex) => {
      return {
        label: label,
        data: xAxisList.map((x, index) => ({ x, y: dataList[index] })),
        borderColor: getColor(colorIndex),
        backgroundColor: "rgba(255,255,255,1)",
        fill: false,
        pointRadius: 4,
        pointHoverRadius: 6,
        spanGaps: true,
      };
    };

    // Initialize data array with datasets created from the dictionary
    let data = Object.keys(dataDict).map((label, index) => createDataset(label, dataDict[label], index));

    return {
      type: "line",
      data: {
        labels: xAxisList,
        datasets: data,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: yAxisLabel,
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return formatNumbers(value / 1000); // Only label up to 100%
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: localization.installedBattery + unit + ")",
              align: "end",
            },
            grid: {
              drawOnChartArea: false,
            },
            ticks: {
              maxRotation: 0,
              minRotation: 0,
              autoSkip: false,
            },
          },
        },
        plugins: {
          legend: {
            display: true,
            position: "top",
          },
          title: {
            display: true,
            text: title,
            font: {
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
        },
      },
    };
  }
}

export default GraphService;
