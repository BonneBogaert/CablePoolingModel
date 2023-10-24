import Annotation from "chartjs-plugin-annotation";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { calculateRateOfChange, dayOfYearToDate, formatNumbers, getColor, interpolate } from "../utils";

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

class GraphService {
  // Method to get the configuration for the KWMax Bar Chart
  static ChargePeakBarChart(calculatedTransportCosts) {
    if (calculatedTransportCosts === null || calculatedTransportCosts === undefined || Object.keys(calculatedTransportCosts).length === 0) {
      return null;
    }

    const allDatasets = Object.keys(calculatedTransportCosts)
      .filter(
        (taskID) => Array.isArray(calculatedTransportCosts[taskID].Charge_peak_week) && calculatedTransportCosts[taskID].Charge_peak_week.length > 0
      )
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
        scales: {
          y: {
            title: {
              display: true,
              text: "kW", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return formatNumbers(value); // No need for '€' prefix here, since it's set as y-axis label
              },
            },
            beginAtZero: true,
          },
          x: {
            title: {
              display: true,
              text: "Weeks", // Set the x-axis label here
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
            text: "Charge peak per week",
            font: {
              size: 16,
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

  static PriceIchargeChart(priceICharge, priceIDischarge, day) {
    if (priceICharge === null || priceIDischarge === null || priceICharge === undefined || priceIDischarge === undefined) {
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
            label: "Charge Price",
            data: firstDayDataCharge,
            backgroundColor: getColor(1), // You might want to adjust colors so that they don't overlap
          },
          {
            // Second dataset (Discharge)
            label: "Discharge Price",
            data: firstDayDataDischarge,
            backgroundColor: getColor(2), // Use a different color for distinction
          },
        ],
      },
      options: {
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
            text: dayOfYearToDate(day) + ": Imbalance market prices per PTU",
            font: {
              size: 16,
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
    if (priceC === null || volumeC === null || priceC === undefined || volumeC === undefined) {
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
            label: "Price",
            data: filteredDayPriceC,
            backgroundColor: getColor(5),
            yAxisID: "yLeft",
          },
          {
            // Second dataset (Volume)
            label: "Volume",
            data: filteredDayVolumeC,
            backgroundColor: getColor(6),
            yAxisID: "yRight",
          },
        ],
      },
      options: {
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
            text: dayOfYearToDate(day) + ": Congestion market prices and volume per hour",
            font: {
              size: 16,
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
    if (RenGen === null || RenGen === undefined || windSolarChecked === null || windSolarChecked === undefined) {
      return null;
    }
    const firstDayRenGen = RenGen.slice(96 * (day - 1), 96 * day);

    const datasetsGraph = [
      {
        // First dataset (Charge)
        label: "Total",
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
        label: "Wind",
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
        label: "Solar",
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
            text: dayOfYearToDate(day) + ": Renewable generation per PTU",
            font: {
              size: 16,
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

  static SoCChart(soc, day) {
    if (soc === null || soc === undefined) {
      return null;
    }
    const daySoc = soc.slice(96 * (day - 1), 96 * day);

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
        datasets: [
          {
            // First dataset (Charge)
            label: "State of Charge",
            data: daySoc,
            borderColor: getColor(7), // Color of the line
            backgroundColor: getColor(7), // Fill color beneath the line
            fill: true, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          },
        ],
      },
      options: {
        scales: {
          y: {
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
            text: dayOfYearToDate(day) + ": State of charge battery per PTU",
            font: {
              size: 16,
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
    if (charging === null || disCharging === null || charging === undefined || disCharging === undefined) {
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
            label: "Charging",
            data: daycharging,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
          {
            // First dataset (Charge)
            label: "Discharging",
            data: daydisCharging,
            borderColor: getColor(6), // Color of the line
            backgroundColor: getColor(6), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
        ],
      },
      options: {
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
            text: dayOfYearToDate(day) + ": Grid Charging and Discharging " + label + " market per PTU",
            font: {
              size: 16,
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
    if (gridcharge === null || rencharge === null || rengen === null || gridcharge === undefined || rencharge === undefined || rengen === undefined) {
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
        label: "Renewable gen",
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
              size: 16,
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
    if (revenue === null || profit === null || revenue === undefined || profit === undefined) {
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
            label: "Revenue",
            data: dayRev,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          },
          {
            // First dataset (Charge)
            label: "Profit",
            data: dayProf,
            borderColor: getColor(4), // Color of the line
            backgroundColor: getColor(4), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 2, // Hide the points
          },
        ],
      },
      options: {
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
            text: dayOfYearToDate(day) + ": Revenue and Profit per PTU",
            font: {
              size: 16,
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

  // Method to get the configuration for the KWMax Bar Chart
  static CumulAndRegularRevenueChart(revenueWeekCumul, revenueWeekRegular) {
    if (revenueWeekCumul === null || revenueWeekRegular === null || revenueWeekCumul === undefined || revenueWeekRegular === undefined) {
      return null;
    }
    return {
      type: "horizontalBar",
      data: {
        labels: revenueWeekCumul.map((_, index) => `${index + 1}`),
        datasets: [
          {
            label: "Cumulative Revenue/MW",
            data: revenueWeekCumul,
            backgroundColor: getColor(1),
          },
          {
            label: "Revenue/MW",
            data: revenueWeekRegular,
            backgroundColor: getColor(2), // Assuming getColor function can handle different indexes
          },
        ],
      },
      options: {
        scales: {
          y: {
            title: {
              display: true,
              text: "Revenue kEUR/MW", // Set the y-axis label here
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
              text: "Weeks", // Set the x-axis label here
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
            text: "Revenue/MW per week",
            font: {
              size: 16,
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

  static RevenuePowerMarkets(revI, revC, powI, powC) {
    if (
      revI === null ||
      revC === null ||
      powI === null ||
      powC === null ||
      revI === undefined ||
      revC === undefined ||
      powI === undefined ||
      powC === undefined
    ) {
      return null;
    }
    return {
      data: {
        labels: ["Revenue Imbalance", "Revenue Congestion", "Power Imbalance", "Power Congestion"],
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
            text: "Revenue and Power per market",
            font: {
              size: 16,
              weight: "bold",
            },
          },
        },
      },
    };
  }

  static RevenuePowerRelation(revenueList, profitList, revenueList_notc, powerList) {
    if (
      revenueList === null ||
      profitList === null ||
      revenueList_notc === null ||
      powerList === null ||
      revenueList === undefined ||
      profitList === undefined ||
      revenueList_notc === undefined ||
      powerList === undefined
    ) {
      return null;
    }

    const baseValueRevenue = revenueList[0];
    const baseValueProfit = profitList[0];
    const baseValueRevenueNotc = revenueList_notc[0];

    const REVENUELIMIT = 90;

    const revenuePercent = revenueList.map((value) => (value / baseValueRevenue) * 100);
    const profitPercent = profitList.map((value) => (value / baseValueRevenue) * 100);
    const revenueNotcPercent = revenueList_notc.map((value) => (value / baseValueRevenue) * 100);

    let intersectionX = 0;
    for (let i = 0; i < revenuePercent.length - 1; i++) {
      if ((revenuePercent[i] < 90 && revenuePercent[i + 1] > 90) || (revenuePercent[i] > 90 && revenuePercent[i + 1] < 90)) {
        intersectionX = parseInt(interpolate(powerList[i], revenuePercent[i], powerList[i + 1], revenuePercent[i + 1], 90));
        break;
      }
    }

    const combinedRevenue = powerList.map((x, index) => ({ x, y: revenuePercent[index] }));
    const combinedProfit = powerList.map((x, index) => ({ x, y: profitPercent[index] }));
    const combinedRevenueNotc = powerList.map((x, index) => ({ x, y: revenueNotcPercent[index] }));

    // Add the new point to each dataset
    combinedRevenue.push({ x: intersectionX, y: null });
    combinedProfit.push({ x: intersectionX, y: null });
    combinedRevenueNotc.push({ x: intersectionX, y: null });

    // Sort each combined array by x value
    const sortFunc = (a, b) => a.x - b.x;
    combinedRevenue.sort(sortFunc);
    combinedProfit.sort(sortFunc);
    combinedRevenueNotc.sort(sortFunc);

    // Extract the sorted x and y values
    const newPowerList = combinedRevenue.map((point) => point.x);
    const newRevenuePercent = combinedRevenue.map((point) => point.y);
    const newProfitPercent = combinedProfit.map((point) => point.y);
    const newRevenueNotcPercent = combinedRevenueNotc.map((point) => point.y);

    console.log(intersectionX);

    return {
      type: "line",
      data: {
        labels: newPowerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Revenue/MW ",
            data: newRevenuePercent,
            borderColor: getColor(2), // Color of the line
            backgroundColor: getColor(2),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
            pointHoverRadius: 7,
            skipNull: true,
          },
          {
            // First dataset (Charge)
            label: "Profit/MW ",
            data: newProfitPercent,
            borderColor: getColor(0), // Color of the line
            backgroundColor: getColor(0),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
            pointHoverRadius: 7,
            skipNull: true,
          },
          {
            // First dataset (Charge)
            label: "(Revenue - TC)/MW",
            data: newRevenueNotcPercent,
            borderColor: getColor(7), // Color of the line
            backgroundColor: getColor(7),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
            pointHoverRadius: 7,
            skipNull: true,
          },
          {
            // New dataset for the intersection point
            type: "scatter",
            label: "Intersection",
            data: [{ x: intersectionX, y: REVENUELIMIT }], // Add the intersection point here
            borderColor: "black", // Style as needed
            backgroundColor: "black",
            pointRadius: 3, // Set the radius for this point
            pointHoverRadius: 6, // Set the hover radius for this point
            showLine: false, // Do not connect this point to any line
            display: true,
          },
        ],
      },
      options: {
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
                // Logic to remove the legend label
                // In this case, removing the label if it's 'Not in Legend'
                return item.text !== "Intersection";
              },
            },
          },
          title: {
            display: true,
            text: "Relative revenue/MW per Power level",
            font: {
              size: 16,
              weight: "bold",
            },
            position: "top",
          },
          datalabels: {
            display: false,
          },
          annotation: {
            drawTime: "beforeDatasetsDraw",
            annotations: [
              {
                type: "line",
                mode: "horizontal",
                scaleID: "y",
                value: REVENUELIMIT, // Place the line at 90%
                borderColor: "black",
                borderWidth: 2, // Make the line thicker
              },
              {
                type: "box",
                xScaleID: "x",
                yScaleID: "y",
                xMin: intersectionX,
                xMax: intersectionX + 0.1, // Or as thin as you want to make it look like a line
                yMin: 0,
                yMax: REVENUELIMIT,
                borderColor: "black",
                borderWidth: 1,
                borderDash: [2, 2],
              },
            ],
          },
        },
      },
    };
  }

  static AbsolutePricePower(revenueList, profitList, powerList) {
    if (
      revenueList === null ||
      profitList === null ||
      powerList === null ||
      revenueList === undefined ||
      profitList === undefined ||
      powerList === undefined
    ) {
      return null;
    }
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Revenue",
            data: revenueList,
            borderColor: getColor(2), // Color of the line
            backgroundColor: getColor(2),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: "Profit",
            data: profitList,
            borderColor: getColor(0), // Color of the line
            backgroundColor: getColor(0),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: "Revenue kEUR/MW", // Set the y-axis label here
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
            text: "Absolute revenue per Power level",
            font: {
              size: 16,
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

  static RateOfChangePricePower(revenueList, profitList, powerList) {
    if (
      revenueList === null ||
      profitList === null ||
      powerList === null ||
      revenueList === undefined ||
      profitList === undefined ||
      powerList === undefined
    ) {
      return null;
    }

    // Calculate rate of change for revenue and profit
    const revenueRateList = calculateRateOfChange(revenueList, powerList);
    const profitRateList = calculateRateOfChange(profitList, powerList);

    // Removing the first element from powerList to align with revenueRateList and profitRateList
    const newPowerList = powerList.slice(1);

    return {
      type: "bar",
      data: {
        labels: newPowerList,
        datasets: [
          {
            label: "Rate of Change of Revenue",
            data: revenueRateList,
            borderColor: getColor(2),
            backgroundColor: getColor(2),
            fill: false,
            pointRadius: 4,
          },
          {
            label: "Rate of Change of Profit",
            data: profitRateList,
            borderColor: getColor(0),
            backgroundColor: getColor(0),
            fill: false,
            pointRadius: 4,
          },
        ],
      },
      options: {
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: "Rate of Change (kEUR/MW^2)",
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
              text: "Installed Battery Power (MW)",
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
            text: "Rate of Change of Revenue and Profit per Power level",
            font: {
              size: 16,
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

  static YearlyPeakPowerRelation(peak, powerList) {
    if (peak === null || powerList === null || peak === undefined || powerList === undefined) {
      return null;
    }
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Charge peak (MW)",
            data: peak,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,

            datalabels: {
              align: "end",
              anchor: "end",
              formatter: function (value, context) {
                const index = context.dataIndex;
                const percentage = formatNumbers((100 * peak[index]) / powerList[index]);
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
        scales: {
          y: {
            min: 0,
            title: {
              display: true,
              text: "Charge peak (MW)", // Set the y-axis label here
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
            text: "Optimized Yearly charge Peak (MW)",
            font: {
              size: 16,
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

  static ShareTCPowerRelation(shareTC, powerList) {
    if (shareTC === null || powerList === null || shareTC === undefined || powerList === undefined) {
      return null;
    }
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Share Max TC",
            data: shareTC,
            borderColor: getColor(8), // Color of the line
            backgroundColor: getColor(8),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
            text: "Share Max possible Transport costs",
            font: {
              size: 16,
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

  static CyclesPowerGraph(cycles, powerList) {
    if (cycles === null || powerList === null || cycles === undefined || powerList === undefined) {
      return null;
    }
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Cycles",
            data: cycles,
            borderColor: getColor(1), // Color of the line
            backgroundColor: getColor(1),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
        ],
      },
      options: {
        scales: {
          y: {
            ticks: {
              callback: function (value) {
                return value; // Only label up to 100%
              },
            },
          },
          x: {
            type: "linear",
            title: {
              display: true,
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
            text: "Chargine/discharging cycles per Power level",
            font: {
              size: 16,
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
