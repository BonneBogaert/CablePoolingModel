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
  static ChargePeakBarChart(calculatedTransportCosts) {
    if (Object.keys(calculatedTransportCosts).length === 0) {
        return null;
    }

    const allDatasets = Object.keys(calculatedTransportCosts)
    .filter(taskID => Array.isArray(calculatedTransportCosts[taskID].Charge_peak_week) && calculatedTransportCosts[taskID].Charge_peak_week.length > 0)
    .map((taskID, index) => {
      const charge_peak_week_temp = calculatedTransportCosts[taskID].Charge_peak_week;
      const cappedArray = charge_peak_week_temp.slice(0, 52);
      const year = calculatedTransportCosts[taskID].Year;
      return {
        label: year,
        data: cappedArray,
        backgroundColor: this.getColor(index),
      };
    });

    allDatasets.sort((a, b) => {
        const sumA = a.data.reduce((acc, curr) => acc + curr, 0);
        const sumB = b.data.reduce((acc, curr) => acc + curr, 0);
        return sumB - sumA;  // Descending order, for ascending use sumA - sumB
    });

    // Check if allDatasets is empty
    if (allDatasets.length === 0) {
        return null;
    }

    return {
      type: 'bar',
      data: {
          labels: Array.from({ length: 52 }, (_, i) => i + 1),  // Assume 52 weeks in a year
          datasets: allDatasets 
      },
      options: {
          scales: {
              y: {
                  title: {
                      display: true,
                      text: 'kW', // Set the y-axis label here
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
                  text: 'Charge peak per week',
                  font: {
                      size: 16,
                      weight: 'bold'
                  }
              }
          }
      }
    };
  
  }

  // Method to get the configuration for the KWMax Bar Chart
  static KWMaxFuture(KWMaxYears, years) {
    const datasets = KWMaxYears.map((chargePeakArray, index) => {
        return {
            label: years[index],  // You can adjust this label as you see fit
            data: chargePeakArray,
            backgroundColor: this.getColor(index),  // Assuming getColor can accept an index to vary the color
        };
    });

    return {
      type: 'bar',
      data: {
          labels: KWMaxYears[0].map((_, index) => `${index + 1}`),
          datasets: datasets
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
                text: 'KWMax per week, future scenarios',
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
                    backgroundColor: this.getColor(1),  // You might want to adjust colors so that they don't overlap
                },
                {  // Second dataset (Discharge)
                    label: 'Discharge Price',
                    data: firstDayDataDischarge,  
                    backgroundColor: this.getColor(2),  // Use a different color for distinction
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
                    text: 'Day '+ day + ': Imbalance market prices',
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
      const dayPriceC = priceC.slice(96*(day-1), 96*day);
      const dayVolumeC = volumeC.slice(96*(day-1), 96*day);

      const filteredDayPriceC = dayPriceC.filter((_, index) => index % 4 === 0);
      const filteredDayVolumeC = dayVolumeC.filter((_, index) => index % 4 === 0);

      return {
        type: 'bar',
        data: {
            labels: filteredDayPriceC.map((_, index) => `${index}`),  // Now, every value represents an hour

            datasets: [
                {  // First dataset (Price)
                    label: 'Price',
                    data: filteredDayPriceC,  
                    backgroundColor: this.getColor(5),
                    yAxisID: 'yLeft'
                },
                {  // Second dataset (Volume)
                    label: 'Volume',
                    data: filteredDayVolumeC,  
                    backgroundColor: this.getColor(6),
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
                    text: 'Day '+ day + ': Congestion market prices and volume',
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

  static RenGenChart(RenGen, solarGen, day) {
      const firstDayRenGen = RenGen.slice(96*(day-1), 96*day);
      const firstDaySolarGen = solarGen.slice(96*(day-1), 96*day);
      const firstDayWindGen = firstDayRenGen.map((value, index) => {
        return value - firstDaySolarGen[index];
      });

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
                    label: 'Total',
                    data: firstDayRenGen,  
                    borderColor: this.getColor(3),  // Color of the line
                    backgroundColor: this.getColor(3),  // Fill color beneath the line
                    fill: false,  // Ensure the area below the line is filled
                    pointRadius: 0,  // Hide the points
                }, 
                {  // First dataset (Charge)
                    label: 'Solar',
                    data: firstDaySolarGen,  
                    borderColor: this.getColor(4),  // Color of the line
                    backgroundColor: this.getColor(4),  // Fill color beneath the line
                    fill: false,  // Ensure the area below the line is filled
                    pointRadius: 0,  // Hide the points
                }, 
                {  // First dataset (Charge)
                    label: 'Wind',
                    data: firstDayWindGen,  
                    borderColor: this.getColor(5),  // Color of the line
                    backgroundColor: this.getColor(5),  // Fill color beneath the line
                    fill: false,  // Ensure the area below the line is filled
                    pointRadius: 0,  // Hide the points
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
                    text: 'Day '+ day + ': Renewable generation',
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

  static SoCChart(soc, day) {
      const daySoc = soc.slice(96*(day-1), 96*day);

      return {
        type: 'line',
        data: {
            labels: daySoc.map((_, index) => {
                if (index % 4 === 0) {  // for every 4th item
                    return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                }
                return '';  // for other items, return an empty string so no label is shown
            }),
            datasets: [
                {  // First dataset (Charge)
                    label: 'State of Charge',
                    data: daySoc,  
                    borderColor: this.getColor(7),  // Color of the line
                    backgroundColor: this.getColor(7),  // Fill color beneath the line
                    fill: true,  // Ensure the area below the line is filled
                    pointRadius: 2,  // Hide the points
                }
            ]
        },
        options: {
            scales: {
                y: {
                    title: {
                        display: true,
                        text: 'MWh', // Set the y-axis label here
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
                    text: 'Day '+ day + ': State of charge battery',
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

  static ChargingChart(charging, disCharging, day, color, label) {
    if (charging && disCharging) {
        const daycharging = charging.slice(96*(day-1), 96*day);
        const daydisCharging = disCharging.slice(96*(day-1), 96*day);

        return {
            type: 'bar',
            data: {
                labels: daycharging.map((_, index) => {
                    if (index % 4 === 0) {  // for every 4th item
                        return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                    }
                    return '';  // for other items, return an empty string so no label is shown
                }),
                datasets: [
                    {  // First dataset (Charge)
                        label: 'Charging',
                        data: daycharging,  
                        borderColor: this.getColor(color),  // Color of the line
                        backgroundColor: this.getColor(color),  // Fill color beneath the line
                        fill: false,  // Ensure the area below the line is filled
                        pointRadius: 0,  // Hide the points
                    },
                    {  // First dataset (Charge)
                        label: 'discharging',
                        data: daydisCharging,  
                        borderColor: this.getColor(color+2),  // Color of the line
                        backgroundColor: this.getColor(color+2),  // Fill color beneath the line
                        fill: false,  // Ensure the area below the line is filled
                        pointRadius: 0,  // Hide the points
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
                        text: 'Day '+ day + ': charging and discharging ' + label +' market',
                        font: {
                            size: 16,
                            weight: 'bold'
                        },
                        position: 'top'
                    }
                }
            }
        };
    } else {
        return null;
    }   
  }  

  static chargingGridRenewableChart(grid, ren, day) {
      const dayGrid = grid.slice(96*(day-1), 96*day);
      const dayRen = ren.slice(96*(day-1), 96*day);

      return {
        type: 'line',
        data: {
            labels: dayGrid.map((_, index) => {
                if (index % 4 === 0) {  // for every 4th item
                    return `${index / 4}`;  // return the hour, e.g., "1:00", "2:00", ...
                }
                return '';  // for other items, return an empty string so no label is shown
            }),
            datasets: [
                {  // First dataset (Charge)
                    label: 'Charging/Discharging grid',
                    data: dayGrid,  
                    borderColor: this.getColor(1),  // Color of the line
                    backgroundColor: this.getColor(1),  // Fill color beneath the line
                    fill: false,  // Ensure the area below the line is filled
                    pointRadius: 2,  // Hide the points
                },
                {  // First dataset (Charge)
                    label: 'renewable generation',
                    data: dayRen,  
                    borderColor: this.getColor(2),  // Color of the line
                    backgroundColor: this.getColor(2),  // Fill color beneath the line
                    fill: false,  // Ensure the area below the line is filled
                    pointRadius: 2,  // Hide the points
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
                    text: 'Day '+ day + ': comparison charging source',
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

  // Method to get the configuration for the KWMax Bar Chart
  static CumulRevenueChart(revenueWeekCumul) {
    return {
      type: 'bar',
      data: {
          labels: revenueWeekCumul.map((_, index) => `${index + 1}`),
          datasets: [{
              label: 'Revenue/MW',
              data: revenueWeekCumul,
              backgroundColor: this.getColor(1),
          }]
      },
      options: {
          scales: {
              y: {
                  title: {
                      display: true,
                      text: '€ (Thousands)/MW', // Set the y-axis label here
                      align: 'end'
                  },
                  ticks: {
                      callback: function(value) {
                          return value / 1000; // No need for '€' prefix here, since it's set as y-axis label
                      }
                  }
              },
              x: {
                  title: {
                      display: true,
                      text: 'Weeks', // Set the x-axis label here
                      align: 'end'
                  },
                  grid: {
                    drawOnChartArea: false, // this will ensure the vertical lines are not drawn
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
                  text: 'Cumulative Revenue/MW per week',
                  font: {
                      size: 16,
                      weight: 'bold'
                  }
              }
          }
      }
    };
  
  }

  static getColor(index) {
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
    return colors[index];
  }
}

export default GraphService;
