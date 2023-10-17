import ChartDataLabels from "chartjs-plugin-datalabels";
import { dayOfYearToDate, formatNumbers, getColor } from "../utils";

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

ChartJS.register(BarElement, CategoryScale, LinearScale, Title, Tooltip, Legend, LineController, LineElement, PointElement, Filler, ChartDataLabels);

class GraphService {
  // Method to get the configuration for the KWMax Bar Chart
  static ChargePeakBarChart(calculatedTransportCosts) {
    if (Object.keys(calculatedTransportCosts).length === 0) {
      return null;
    }

    const allDatasets = Object.keys(calculatedTransportCosts)
      .filter(
        (taskID) => Array.isArray(calculatedTransportCosts[taskID].Charge_peak_week) && calculatedTransportCosts[taskID].Charge_peak_week.length > 0
      )
      .map((taskID, index) => {
        const charge_peak_week_temp = calculatedTransportCosts[taskID].Charge_peak_week;
        const cappedArray = charge_peak_week_temp.slice(0, 52);
        const year = calculatedTransportCosts[taskID].graphLabel;
        return {
          label: year,
          data: cappedArray,
          backgroundColor: getColor(index),
        };
      });

    allDatasets.sort((a, b) => {
      const sumA = a.data.reduce((acc, curr) => acc + curr, 0);
      const sumB = b.data.reduce((acc, curr) => acc + curr, 0);
      return sumB - sumA; // Descending order, for ascending use sumA - sumB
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
                return value; // No need for '€' prefix here, since it's set as y-axis label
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
              text: "€/MWh", // Set the y-axis label here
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
              text: "€/MWh",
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

  static RenGenChart(RenGen, solarGen, windgen, day) {
    const firstDayRenGen = RenGen.slice(96 * (day - 1), 96 * day);
    const firstDaySolarGen = solarGen.slice(96 * (day - 1), 96 * day);
    const firstDayWindGen = windgen.slice(96 * (day - 1), 96 * day);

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
        datasets: [
          {
            // First dataset (Charge)
            label: "Total",
            data: firstDayRenGen,
            borderColor: getColor(3), // Color of the line
            backgroundColor: getColor(3), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
          {
            // First dataset (Charge)
            label: "Solar",
            data: firstDaySolarGen,
            borderColor: getColor(4), // Color of the line
            backgroundColor: getColor(4), // Fill color beneath the line
            fill: false, // Ensure the area below the line is filled
            pointRadius: 0, // Hide the points
          },
          {
            // First dataset (Charge)
            label: "Wind",
            data: firstDayWindGen,
            borderColor: getColor(5), // Color of the line
            backgroundColor: getColor(5), // Fill color beneath the line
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
    if (charging && disCharging) {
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
              text: dayOfYearToDate(day) + ": Charging and Discharging " + label + " market per PTU",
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
    } else {
      return null;
    }
  }

  static chargingGridRenewableChart(gridcharge, rencharge, curtailment, rengen, solarGen, day) {
    const dayGrid = gridcharge.slice(96 * (day - 1), 96 * day);
    const dayRen = rencharge.slice(96 * (day - 1), 96 * day);
    const dayCurtail = curtailment.slice(96 * (day - 1), 96 * day);
    const dayRenGen = rengen.slice(96 * (day - 1), 96 * day);
    const daySolarGen = solarGen.slice(96 * (day - 1), 96 * day);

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
      {
        label: "Solar gen",
        data: daySolarGen,
        borderColor: getColor(8), // Color of the line
        backgroundColor: getColor(8), // Fill color beneath the line
        fill: false, // Ensure the area below the line is filled
        pointRadius: 2, // Hide the points
      },
    ];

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
            text: "Day " + day + ": Comparison charging source per PTU",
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
              text: "€", // Set the y-axis label here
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
            text: "Day " + day + ": Revenue and Profit per PTU",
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
              text: "€ (Thousands)/MW", // Set the y-axis label here
              align: "end",
            },
            ticks: {
              callback: function (value) {
                return value / 1000; // No need for '€' prefix here, since it's set as y-axis label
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
                return `${actualValue} ${unit}`;
              },
            },
          },
        ],
      },
      options: {
        scales: {
          y: {
            title: {
              display: true,
              text: "Percentage (%)",
            },
            beginAtZero: true,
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
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "Revenue/MW ",
            data: revenueList,
            borderColor: getColor(2), // Color of the line
            backgroundColor: getColor(2),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: "Profit/MW ",
            data: profitList,
            borderColor: getColor(0), // Color of the line
            backgroundColor: getColor(0),
            fill: false, // Ensure the area below the line is filled
            pointRadius: 4,
          },
          {
            // First dataset (Charge)
            label: "(Revenue - TC)/MW",
            data: revenueList_notc,
            borderColor: getColor(7), // Color of the line
            backgroundColor: getColor(7),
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
                return value / 1000; // No need for '€' prefix here, since it's set as y-axis label
              },
            },
          },
          x: {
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
            text: "Revenue/MW per Power level",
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
    return {
      type: "line",
      data: {
        labels: powerList,
        datasets: [
          {
            // First dataset (Charge)
            label: "KWContract peak (MW)",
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

                const percentage = (100 * peak[index]) / powerList[index];

                return `${percentage} %`;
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
              text: "KWContract peak (MW)", // Set the y-axis label here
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
            text: "Optimized KWContract Peak (MW)",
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

  static ShareTCPowerRelation(shareTC, powerList) {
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
            title: {
              display: true,
              text: "Share (%)", // Set the y-axis label here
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
              text: "Installed Battery Power (MW)", // Set the x-axis label here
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
}
export default GraphService;
