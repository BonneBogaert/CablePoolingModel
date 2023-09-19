import { 
    Chart as ChartJS, 
    BarElement, 
    CategoryScale, 
    LinearScale, 
    Title,
    Tooltip, 
    Legend,
    LineController, 
    LineElement, 
    PointElement,
    Filler
} from 'chart.js';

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
    Filler
);

class GraphService {

  // Method to get the configuration for the KWMax Bar Chart
  static KWMaxBarChart(KWMax_week) {
    const colors = [
      'rgba(255, 99, 132, 0.5)',  // Red
    ];

    return {
        type: 'bar',
      data: {
          labels: KWMax_week.map((_, index) => `${index + 1}`),
          datasets: [{
              label: 'KWMax',
              data: KWMax_week,
              backgroundColor: colors[0],
          }]
      },
      options: {
          scales: {
              y: {
                  title: {
                      display: true,
                      text: '€', // Set the y-axis label here
                      align: 'end'
                  },
                  ticks: {
                      callback: function(value) {
                          return value; // No need for '€' prefix here, since it's set as y-axis label
                      }
                  }
              },
              x: {
                  title: {
                      display: true,
                      text: 'Weeks', // Set the x-axis label here
                      align: 'end'
                  },
                  ticks: {
                      maxRotation: 0, // Prevents ticks from rotating
                      minRotation: 0  // Prevents ticks from rotating
                  }
              }
          },
          plugins: {
              legend: {
                  display: true,
                  position: 'top'
              },
              title: {
                  display: true,
                  text: 'KWMax costs per week',
                  font: {
                      size: 16,
                      weight: 'bold'
                  }
              }
          }
      }
    };
  
  }

  static PriceIchargeChart(priceICharge, priceIDischarge, day) {
    const colors = [
        'rgba(255, 99, 132, 0.5)',  // Red
        'rgba(54, 162, 235, 0.8)',  // Blue
        'rgba(255, 206, 86, 0.8)',  // Yellow
        'rgba(75, 192, 192, 0.5)',  // Green
        'rgba(153, 102, 255, 0.5)', // Purple
        'rgba(255, 159, 64, 0.5)',  // Orange
        'rgba(99, 132, 255, 0.5)',  // Light Blue
        'rgba(192, 192, 75, 0.5)',  // Light Green
        'rgba(255, 102, 153, 0.5)', // Pink
        'rgba(128, 0, 0, 0.5)'      // Maroon
      ];

      const firstDayDataCharge = priceICharge.slice(96*(day-1), 96*day);
      const firstDayDataDischarge = priceIDischarge.slice(96*(day-1), 96*day);

      return {
        type: 'bar',
        data: {
            labels: firstDayDataCharge.map((_, index) => {
                if (index % 4 === 0) {  // for every 4th item
                    return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                }
                return '';  // for other items, return an empty string so no label is shown
            }),
            datasets: [
                {  // First dataset (Charge)
                    label: 'Charge Price',
                    data: firstDayDataCharge,  
                    backgroundColor: colors[1],  // You might want to adjust colors so that they don't overlap
                },
                {  // Second dataset (Discharge)
                    label: 'Discharge Price',
                    data: firstDayDataDischarge,  
                    backgroundColor: colors[2],  // Use a different color for distinction
                }
            ]
        },
        options: {
            scales: {
                y: {
                    title: {
                        display: true,
                        text: '€/MWh', // Set the y-axis label here
                        align: 'end'
                    },                    
                    ticks: {
                        callback: function(value) {
                            return value; // No need for '€' prefix here, since it's set as y-axis label
                        }
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Hours', // Set the x-axis label here
                        align: 'end'
                    },
                    grid: {
                        drawOnChartArea: false, // this will ensure the vertical lines are not drawn
                    },
                    ticks: {
                        maxRotation: 0, // Prevents ticks from rotating
                        minRotation: 0,  // Prevents ticks from rotating
                        autoSkip: false
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                title: {
                    display: true,
                    text: 'Day'+ day + ': Imbalance market prices',
                    font: {
                        size: 16,
                        weight: 'bold'
                    },
                    position: 'top'
                }
            }
        }
      };
  }

  static CongestionChart(priceC, volumeC, day) {
    const colors = [
        'rgba(255, 99, 132, 0.5)',  // Red
        'rgba(54, 162, 235, 0.8)',  // Blue
        'rgba(255, 206, 86, 0.8)',  // Yellow
        'rgba(75, 192, 192, 0.5)',  // Green
        'rgba(153, 102, 255, 0.5)', // Purple
        'rgba(255, 159, 64, 0.5)',  // Orange
        'rgba(99, 132, 255, 0.5)',  // Light Blue
        'rgba(192, 192, 75, 0.5)',  // Light Green
        'rgba(255, 102, 153, 0.5)', // Pink
        'rgba(128, 0, 0, 0.5)'      // Maroon
      ];

      const dayPriceC = priceC.slice(96*(day-1), 96*day);
      const dayVolumeC = volumeC.slice(96*(day-1), 96*day);

      return {
        type: 'bar',
        data: {
            labels: dayPriceC.map((_, index) => {
                if (index % 4 === 0) {  // for every 4th item
                    return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                }
                return '';  // for other items, return an empty string so no label is shown
            }),
            datasets: [
                {  // First dataset (Price)
                    label: 'Price',
                    data: dayPriceC,  
                    backgroundColor: colors[5],
                    yAxisID: 'yLeft'
                },
                {  // Second dataset (Volume)
                    label: 'Volume',
                    data: dayVolumeC,  
                    backgroundColor: colors[6],
                    yAxisID: 'yRight'
                }
            ]            
        },
        options: {
            scales: {
                yLeft: {
                    type: 'linear', 
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: '€/MWh',
                        align: 'end'
                    },
                },
                yRight: {
                    type: 'linear', 
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'MW',
                        align: 'end'
                    },
                    grid: {
                        drawOnChartArea: false, 
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Hours', // Set the x-axis label here
                        align: 'end'
                    },
                    grid: {
                        drawOnChartArea: false, // this will ensure the vertical lines are not drawn
                    },
                    ticks: {
                        maxRotation: 0, // Prevents ticks from rotating
                        minRotation: 0,  // Prevents ticks from rotating
                        autoSkip: false
                    }
                }
                
            },            
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                title: {
                    display: true,
                    text: 'Day'+ day + ': Congestion market prices and volume',
                    font: {
                        size: 16,
                        weight: 'bold'
                    },
                    position: 'top'
                }
            }
        }
      };
  }

  static RenGenChart(RenGen, day) {
    const colors = [
        'rgba(255, 99, 132, 0.5)',  // Red
        'rgba(54, 162, 235, 0.8)',  // Blue
        'rgba(255, 206, 86, 0.8)',  // Yellow
        'rgba(75, 192, 192, 0.5)',  // Green
        'rgba(153, 102, 255, 0.5)', // Purple
        'rgba(255, 159, 64, 0.5)',  // Orange
        'rgba(99, 132, 255, 0.5)',  // Light Blue
        'rgba(192, 192, 75, 0.5)',  // Light Green
        'rgba(255, 102, 153, 0.5)', // Pink
        'rgba(128, 0, 0, 0.5)'      // Maroon
      ];

      const firstDayRenGen = RenGen.slice(96*(day-1), 96*day);

      return {
        type: 'line',
        data: {
            labels: firstDayRenGen.map((_, index) => {
                if (index % 4 === 0) {  // for every 4th item
                    return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                }
                return '';  // for other items, return an empty string so no label is shown
            }),
            datasets: [
                {  // First dataset (Charge)
                    label: 'Renewable Generation',
                    data: firstDayRenGen,  
                    borderColor: colors[3],  // Color of the line
                    backgroundColor: colors[3],  // Fill color beneath the line
                    fill: true,  // Ensure the area below the line is filled
                }
            ]
        },
        options: {
            scales: {
                y: {
                    title: {
                        display: true,
                        text: 'MW', // Set the y-axis label here
                        align: 'end'
                    },                    
                    ticks: {
                        callback: function(value) {
                            return value; // No need for '€' prefix here, since it's set as y-axis label
                        }
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Hours', // Set the x-axis label here
                        align: 'end'
                    },
                    grid: {
                        drawOnChartArea: false, // this will ensure the vertical lines are not drawn
                    },
                    ticks: {
                        maxRotation: 0, // Prevents ticks from rotating
                        minRotation: 0,  // Prevents ticks from rotating
                        autoSkip: false
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                },
                title: {
                    display: true,
                    text: 'Day'+ day + ': Renewable generation',
                    font: {
                        size: 16,
                        weight: 'bold'
                    },
                    position: 'top'
                }
            }
        }
      };
  }
}

export default GraphService;
