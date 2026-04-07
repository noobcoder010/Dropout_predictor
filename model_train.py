import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

# Load dataset
df = pd.read_csv("college_dropout_1200_rows.csv")

# ----------------------------
# Select IMPORTANT features only
# (more generalizable)
# ----------------------------
features = [
    "Semester_GPA",
    "Attendance_Percentage",
    "Backlogs",
    "Study_Hours_per_day"
]

X = df[features]
y = df["Dropout"]

# ----------------------------
# Scale data (IMPORTANT)
# ----------------------------
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# ----------------------------
# Train-Test Split
# ----------------------------
X_train, X_test, y_train, y_test = train_test_split(
    X_scaled, y, test_size=0.2, random_state=42
)

# ----------------------------
# Train Logistic Regression
# ----------------------------
model = LogisticRegression()
model.fit(X_train, y_train)

# ----------------------------
# Function for individual prediction
# ----------------------------
def predict_dropout(gpa, attendance, backlogs, study_hours):
    data = [[gpa, attendance, backlogs, study_hours]]
    data_scaled = scaler.transform(data)
    
    prob = model.predict_proba(data_scaled)[0][1]
    
    return round(prob * 100, 2)

# ----------------------------
# Example Predictions
# ----------------------------
# print("Student 1:", predict_dropout(5.0, 60, 3, 2), "%")
# print("Student 2:", predict_dropout(8.5, 90, 0, 5), "%")
# print("Student 3:", predict_dropout(4.2, 45, 5, 1), "%")