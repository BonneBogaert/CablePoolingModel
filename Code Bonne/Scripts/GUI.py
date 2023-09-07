import customtkinter as ctk
from tkinter import ttk
from PIL import Image
import pandas as pd
import time
import os
from tkinter import filedialog
import matplotlib.pyplot as plt
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg

class GUI:
    def __init__(self, computation):
        self.computation = computation
        # Set the appearance of the GUI
        ctk.set_appearance_mode("system") # "dark" or "light" OR "system"
        ctk.set_default_color_theme("green") # color scheme
        ctk.set_widget_scaling(0.8)  # widget dimensions and text size
        ctk.set_window_scaling(0.8)  # window geometry dimensions
        
        self.weekly_intervals = None
        self.weekly_intervals_count = None                
        self.price_i_charge = None
        self.price_i_discharge = None
        self.price_c = None
        self.volume_c = None
        self.renewable_generation = None
        
        root = ctk.CTk()
        self.root = root
        
        root.title("Cable Pooling Model")
        root.iconbitmap(default="Images\Ventolines_Logo.png")
        
        self.screen_width = root.winfo_screenwidth()
        self.screen_height = root.winfo_screenheight() 
        self.font_size_title = int(self.screen_width * 0.03)
        self.font_size_big = int(self.screen_width * 0.016)
        self.font_size_medium = int(self.screen_width * 0.01)
        
        # Set the window size to match the screen size
        self.previous_size = (self.screen_width, self.screen_height)                
        root.geometry(f"{self.screen_width}x{self.screen_height}")
        
        root.grid_columnconfigure(0, weight=1, minsize=self.screen_width//4)
        root.grid_columnconfigure(1, weight=2, minsize=self.screen_width//4)
        root.grid_columnconfigure(2, weight=4, minsize=self.screen_width//2)
        
        root.grid_rowconfigure(0, weight=1)
        root.grid_rowconfigure(1, weight=20)
                
        #Put Ventolines image in the top left corner
        logo = Image.open("Images\Ventolines_Logo.png")
        width, height = logo.size 
        ratio = int(self.screen_width/10)/width        
        logo_ventolines = ctk.CTkImage(light_image=Image.open("Images\Ventolines_Logo.png"), size=(width*ratio, height*ratio))
        logo_ventolines_label = ctk.CTkLabel(master=root, image=logo_ventolines, text="")
        logo_ventolines_label.grid(row=0, column=0, padx=30, pady = (7,0), sticky="nw")
        
        #title
        title_label = ctk.CTkLabel(master=root, text="Cable Pooling Model", font=("Roboto", self.font_size_title, "bold"))
        title_label.grid(row=0, column=1, padx=10, columnspan=4, sticky="w")
        
        self.design_input_tile(root)
        
        self.design_info_area(root)
        
        self.design_graph_area(root)
        
        root.bind("<Configure>", self.on_window_configure)
        
        root.mainloop()
        
        root.geometry(f"{self.screen_width}x{self.screen_height}")
        
    def on_window_configure(self, event):
        #TODO: make it faster and able to resize screen (mouse UP?)
        self.screen_width = self.root.winfo_screenwidth()
        self.screen_height = self.root.winfo_screenheight()
                                
        # Check if the size is within a believable range
        if (800 <= self.screen_width  <= 1920 and 600 <= self.screen_height <= 1080 and 
            (self.screen_width, self.screen_height) != self.previous_size) and (self.screen_width != 199 or self.screen_height != 199 or self.screen_width != 200 or self.screen_height != 200):
            self.previous_size = (self.screen_width , self.screen_height)
            
            # Calculate a scaling factor based on the screen area
            reference_area = 1920 * 1006  # Reference screen area
            screen_area = self.screen_width * self.screen_height
            scaling_factor = (screen_area / reference_area) ** 0.5
            print("Scaling factor:", scaling_factor)
                        
            ctk.set_widget_scaling(scaling_factor)  # widget dimensions and text size
            
            print(f"Window resized to {self.screen_width }x{self.screen_height }")
                
    def design_input_tile(self, root):
        # Create a frame for the input fields
        input_frame = ctk.CTkFrame(master=root)        
        input_frame.grid(row=1, column=0, padx=(30,15), pady=(0, 30), sticky="nsew")
        input_frame.columnconfigure(0, weight=1)
        self.input_frame = input_frame

        # Create a title for the input fields
        label = ctk.CTkLabel(master=input_frame, text="Input variables", font=("Roboto", self.font_size_big))
        label.grid(row=0, column=0, padx=20, pady=12, columnspan=3, sticky="w")

        input_names = ["efficiency (%)", "max_soc (MWh)", "min_soc (MWh)", "charge_rate (MWh/PTU)", "discharge_rate (MWh/PTU)", "charge_cost (€)", "discharge_cost (€)", "curtailment_cost (€/MWh)", "KWcontract_costs (€/MWh)", "KWmax_costs (€/MWh)"]
        self.placeholder_values = ["0.922", "112", "0", "14", "14", "41.79", "41.79", "74.48", "54480", "3840"]
        
        self.input_entries = []
                
        # Iterate through the input names and create labels and entries under eachother
        for i, input_name in enumerate(input_names):
            input_labels = ctk.CTkLabel(master=input_frame, text=input_name, font=("Roboto", self.font_size_medium))
            input_labels.grid(row=i+1, column=0, padx=(20,0), pady=3,sticky="w", columnspan=3)
            
            input_frame.update_idletasks()    

            self.input_entry = ctk.CTkEntry(master=input_frame, placeholder_text=self.placeholder_values[i], font=("Roboto", self.font_size_medium), width=input_frame.winfo_width()//3)
            self.input_entry.grid(row=i+1, column=2, padx=20, pady=3, sticky="e")                  
            self.input_entries.append(self.input_entry)
        
        Bess_label = ctk.CTkLabel(master=input_frame, text="BESS ratio (1C)", font=("Roboto", self.font_size_medium))
        Bess_label.grid(row=len(input_names)+1, column=0, padx=20, pady=5, sticky="w")
        self.Bess_Label = Bess_label
        
        Bess_slider = ctk.CTkSlider(master=input_frame, from_= 0.25, to=2, number_of_steps=7, command=self.slider_event)
        Bess_slider.grid(row=len(input_names)+1, column=2, padx=20, pady=5, sticky="e")
        self.Bess_slider = Bess_slider
        
        Import_model_label = ctk.CTkLabel(master=input_frame, text="Dataset", font=("Roboto", self.font_size_medium))
        Import_model_label.grid(row=len(input_names)+2, column=0, padx=20, pady=(5,5), sticky="w")
        
        Import_model_button = ctk.CTkButton(master=input_frame, text="<Import model>", font=("Roboto", self.font_size_medium), command=self.import_model)
        Import_model_button.grid(row=len(input_names)+2, column=2, padx=20, pady=(8,8), sticky="e")
        self.Import_model_button = Import_model_button
        
        solver_select_label = ctk.CTkLabel(master=input_frame, text="Solver", font=("Roboto", self.font_size_medium))
        solver_select_label.grid(row=len(input_names)+3, column=0, padx=20, pady=(5,5), sticky="w")
        
        solver_select_button = ctk.CTkOptionMenu(master=input_frame, values=["gurobi"], font=("Roboto", self.font_size_medium))
        solver_select_button.grid(row=len(input_names)+3, column=2, padx=20, pady=(8,8), sticky="e")
        
        run_button = ctk.CTkButton(master=input_frame, text="Solve", font=("Roboto", self.font_size_medium, "bold"), command=self.start_computation)
        run_button.grid(row=len(input_names)+4, column=0, padx=20, pady=(20,20), columnspan=3)
        run_button.configure(state="disabled")
        self.run_button = run_button
        
    def slider_event(self, value):
        self.Bess_Label.configure(text=f"BESS ratio ({value} C)", font=("Roboto", self.font_size_medium))
        
    def import_model(self):        
        print("Importing model...")
        
        self.run_button.configure(state="disabled")
        self.Import_model_button.configure(text="Loading Model...")
        
        file_path = filedialog.askopenfilename()
        # Check if a file was selected
        if file_path:
            # Extract the filename from the full path
            file_name = os.path.basename(file_path)
            print("Selected file:", file_path)
            print("File name:", file_name)

            # Check the file extension to determine its format
            file_extension = os.path.splitext(file_name)[1].lower()
            
            df = None

            if file_extension == ".xlsx":
                # Read XLSX file using pandas
                try:
                    df = pd.read_excel(file_path)
                    print("Read XLSX file successfully.")
                except Exception as e:
                    print("Error reading XLSX file:", str(e))
            elif file_extension == ".csv":
                # Read CSV file using pandas
                try:
                    df = pd.read_csv(file_path)
                    print("Read CSV file successfully.")
                except Exception as e:
                    print("Error reading CSV file:", str(e))
            else:
                print("Unsupported file format. Please select an XLSX or CSV file.")
                self.Import_model_button.configure(text="Unsupported!")
                
            if df is not None:
                # Update the button text with the file name
                self.Import_model_button.configure(text=file_name)
                
                timesteps = df.index.tolist()
                self.timesteps = timesteps
                self.weekly_intervals = [timesteps[i:i + 672] for i in range(0, len(timesteps), 672)]
                self.weekly_intervals_count = len(self.weekly_intervals)
                
                self.price_i_charge = {t: df.loc[t, 'Charge Price I'] for t in timesteps}
                self.price_i_discharge = {t: df.loc[t, 'Discharge Price I'] for t in timesteps}
                self.price_c = {t: df.loc[t, 'Price C'] if not pd.isnull(df.loc[t, 'Price C']) else None for t in timesteps}
                self.volume_c = {t: df.loc[t, 'Volume C'] if not pd.isnull(df.loc[t, 'Volume C']) else None for t in timesteps}
                self.renewable_generation = {t: df.loc[t, 'Renewable Energy Generation'] for t in timesteps}
                
                self.run_button.configure(state="normal") #normal
        else:
            print("No file selected.")
        
    def start_computation(self):
        self.start_time = time.time()
        # Get input values from Entry fields
        
        self.run_button.configure(text="Solving...", state="disabled")
        
        if (self.weekly_intervals_count is not None and 
            self.price_i_charge is not None and 
            self.price_i_discharge is not None and 
            self.price_c is not None and 
            self.volume_c is not None and 
            self.renewable_generation is not None):
            
            print("Loading data...")
            
            # Get the values from the entry fields
            entries = self.input_entries
            final_entries = []
            for i, input_value in enumerate(entries):
                if input_value.get() == "": # if it is empty, use the placeholder value
                    final_entries.append(float(self.placeholder_values[i]))
                else: # else use the value from the entry field
                    final_entries.append(float(input_value.get()))
                    
            # Call the Computation class to run computations
            #"efficiency", "max_soc", "min_soc", "charge_rate", "discharge_rate", "charge_cost", "discharge_cost", "curtailment_cost", "KWcontract_costs", "KWmax_costs"
            results = self.computation.start_computation(self.timesteps, self.price_i_charge, self.price_i_discharge, self.price_c, self.volume_c, 
                                               self.renewable_generation, final_entries[0], final_entries[3], final_entries[4], final_entries[1], final_entries[2], 
                                               final_entries[5], final_entries[6], final_entries[7], self.weekly_intervals, self.weekly_intervals_count, final_entries[8], final_entries[9])
            
            self.post_process_results(results)
        else:
            print("Error: Some data is missing. Please ensure all required variables are properly initialized.")
            
    def design_info_area(self, root):
        # Create a frame for the input fields
        info_frame = ctk.CTkFrame(master=root)
        info_frame.grid(row=1, column=1, padx=15, pady=(0, 30), sticky="nsew")
        info_frame.columnconfigure(0, weight=1)
        
        # Create a title for the info frame
        info_title_label = ctk.CTkLabel(master=info_frame, text="Run info", font=("Roboto", self.font_size_big))
        info_title_label.pack(padx=20, pady=12, anchor="w")
        
        # runtime of solver
        runtime_info_label = ctk.CTkLabel(master=info_frame, text="Runtime: ", font=("Roboto", self.font_size_medium))
        runtime_info_label.pack(padx=20, anchor="w")
        self.runtime_info_label = runtime_info_label    
                
        # solvertime of solver
        solvertime_info_label = ctk.CTkLabel(master=info_frame, text="Solvertime: ", font=("Roboto", self.font_size_medium))
        solvertime_info_label.pack(padx=20, anchor="w")
        self.solvertime_info_label = solvertime_info_label    
                
        # objective of solver
        objective_info_label = ctk.CTkLabel(master=info_frame, text="Objective: ", font=("Roboto", self.font_size_medium))
        objective_info_label.pack(padx=20, anchor="w")
        self.objective_info_label = objective_info_label       
        
        # save params
        save_info_label = ctk.CTkLabel(master=info_frame, text="Save simulation", font=("Roboto", self.font_size_medium, "bold"))
        save_info_label.pack(padx=20, anchor="w")

    def design_graph_area(self, root):
        # Create a frame for the graphs
        graph_frame = ctk.CTkFrame(master=root)
        graph_frame.grid(row=1, column=2, padx=(15, 30), pady=(0, 30), columnspan=2, sticky="nsew")
        
        # Create a title for the graph area
        graph_title_label = ctk.CTkLabel(master=graph_frame, text="Results", font=("Roboto", self.font_size_big))
        graph_title_label.grid(row=0, column=0, padx=15, pady=(12, 0), sticky="nw")
        
        graph_frame.grid_columnconfigure(0, weight=1)
        graph_frame.grid_columnconfigure(1, weight=5)        
        graph_frame.grid_rowconfigure(0, weight=1)
        graph_frame.grid_rowconfigure(1, weight=30)
        graph_frame.grid_rowconfigure(2, weight=30)
        
        #################SETTINGS#################	
        graph_frame_settings = ctk.CTkFrame(master=graph_frame)
        graph_frame_settings.grid(row=1, column=0, padx=15, pady=(0, 15), sticky="nsew")
        
        # Create a title for the graph area
        graph_title_selection_label = ctk.CTkLabel(master=graph_frame_settings, text="Graph selection", font=("Roboto", self.font_size_medium, "bold"))
        graph_title_selection_label.pack(padx=15, pady=8, anchor="nw")
        
        check_var = ctk.BooleanVar(value=False)
        checkbox_KWMax_graph = ctk.CTkCheckBox(master=graph_frame_settings, text="Transport costs", command=lambda: self.checkbox_event(1, checkbox_KWMax_graph.get()), onvalue=True, offvalue=False, variable=check_var)
        checkbox_KWMax_graph.pack(padx=15, pady=8, anchor="w")
        checkbox_KWMax_graph.configure(state="disabled")
        self.checkbox_KWMax_graph = checkbox_KWMax_graph
        
        #################TABLE#################	
        graph_frame_table = ctk.CTkFrame(master=graph_frame)
        graph_frame_table.grid(row=2, column=0, padx=15, pady=(0, 15), sticky="nsew")
        self.graph_frame_table = graph_frame_table         
        
        graph_frame_table.grid_columnconfigure(0, weight=1)       
        
        graph_title_selection_label = ctk.CTkLabel(master=graph_frame_table, text="Table: ", font=("Roboto", self.font_size_medium, "bold"))
        graph_title_selection_label.grid(row=0, column=0, padx=15, pady=(0, 15), sticky="nw")   
                
        #################GRAPH#################	
        graph_frame_tiles = ctk.CTkScrollableFrame(master=graph_frame)
        graph_frame_tiles.grid(row=1, column=1, padx=(0, 15), pady=(0, 15), sticky="nsew", rowspan=2)
        self.graph_frame_tiles = graph_frame_tiles

    def design_graph(self, index):
        # Create and arrange the graphs in a grid    
        canvas = FigureCanvasTkAgg(self.create_graph(), master=self.graph_frame_tiles)
        canvas_widget = canvas.get_tk_widget()
        canvas_widget.pack(padx=30, pady=15, anchor="n")
        canvas_widget.config(width=self.screen_width//5, height=self.screen_width//6)    
        canvas.draw()
        self.canvas_widget = canvas_widget
    
    def design_table(self, index):
        if self.modelling_results is not None:
            if index == 1:    #transport costs                
                self.graph_frame_table.grid_rowconfigure(0, weight=1)
                self.graph_frame_table.grid_rowconfigure(1, weight=1)
                self.graph_frame_table.grid_rowconfigure(2, weight=100)
                self.graph_frame_table.grid_rowconfigure(3, weight=1)
                
                KWcontract_cost = self.modelling_results[1].grid_charge_peak.value * self.modelling_results[11]
                 
                table_top_label = ctk.CTkLabel(master=self.graph_frame_table, text=(f"KWcontract: €{KWcontract_cost: .2f}"), font=("Roboto", self.font_size_medium))
                table_top_label.grid(row=1, column=0, padx=15, sticky="nw") 
                self.table_top_label = table_top_label
                
                columns = ("Weeks", "KW Max")
                table_value = ttk.Treeview(master=self.graph_frame_table, columns=columns, show="headings")   
                for col in columns:
                    table_value.heading(col, text=col)
                    table_value.column(col, width=self.screen_width//17)

                # Insert sample data
                total_kwmax_costs = 0
                for i in range(0, 52):
                    max_charge_peak = self.modelling_results[1].grid_max_charge_peak[i].value
                    KWmax_costs = self.modelling_results[12] #KWMax costs
                    total_weekly_costs = max_charge_peak * KWmax_costs
                    total_kwmax_costs += total_weekly_costs
                    table_value.insert("", "end", values=(f"Week {i+1}", f"€ {total_weekly_costs: .2f}"))
                    
                table_value.grid(row=2, column=0, padx=15, sticky="nsew")
                self.table_value = table_value
                                                
                total_cost = total_kwmax_costs + KWcontract_cost    
                
                table_bot_label = ctk.CTkLabel(master=self.graph_frame_table, text=(f"Total cost: €{total_cost: .2f}"), font=("Roboto", self.font_size_medium, "bold"))
                table_bot_label.grid(row=3, column=0, padx=15, pady=(0, 15), sticky="sw") 
                self.table_bot_label = table_bot_label
    
    def checkbox_event(self, index, state):     
        #check if index equqls 0,1 or 2 
        if state == True:
            self.design_table(index)
            self.design_graph(index)
        else:
            if self.table_value is not None:
                self.table_value.destroy()
            if self.canvas_widget is not None:
                self.canvas_widget.destroy()
            if self.table_top_label is not None:
                self.table_top_label.destroy()
            if self.table_bot_label is not None:
                self.table_bot_label.destroy()
        
    def create_graph(self):
        # Create sample data
        x = [1, 2, 3, 4, 5]
        y = [10, 20, 25, 30, 35]

        # Create a figure and axis
        fig, ax = plt.subplots()

        # Plot the data
        ax.plot(x, y, label='Sample Data')

        # Customize the plot (e.g., labels, titles, etc.)
        ax.set_xlabel('X-axis')
        ax.set_ylabel('Y-axis')
        ax.set_title('Sample Plot')
        ax.legend()

        return fig
    
    def post_process_results(self, modelling_results):
        self.modelling_results = modelling_results
        print("Post-processing results...")
        
        self.run_button.configure(state="normal", text="Solve")
        
        # Print elapsed time in minutes
        elapsed = (time.time() - self.start_time) / 60

        if elapsed < 1:
            elapsed_time_str = f"Runtime: {elapsed*60:.2f} sec"
        else:
            elapsed_time_str = f"Runtime: {elapsed:.2f} min"

        self.runtime_info_label.configure(text=elapsed_time_str)
        
        # Extract relevant solver information
        solver_output = modelling_results[0].termination_condition
        
        self.solvertime_info_label.configure(text=f"Solvertime: {modelling_results[0].time:.2f} sec")

        # Parse the solver's output to extract specific information
        for line in solver_output.split('\n'):
            if "Objective" in line:
                self.objective_info_label.configure(text=f"Objective: {line}")
                
        self.checkbox_KWMax_graph.configure(state="normal")
        
        
        
        
        
        
        
    