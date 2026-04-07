from flask import Flask, request, jsonify, render_template
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from model_train import predict_dropout

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///students.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

class Student(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    gpa = db.Column(db.Float, nullable=False)
    attendance = db.Column(db.Float, nullable=False)
    backlogs = db.Column(db.Integer, nullable=False)
    study_hours = db.Column(db.Float, nullable=False)
    dropout_probability = db.Column(db.Float, nullable=False)
    risk_level = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'gpa': self.gpa,
            'attendance': self.attendance,
            'backlogs': self.backlogs,
            'study_hours': self.study_hours,
            'dropout_probability': self.dropout_probability,
            'risk_level': self.risk_level,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S')
        }

@app.before_request
def create_tables():
    if not hasattr(app, 'tables_created'):
        with app.app_context():
            db.create_all()
        app.tables_created = True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()
        
        gpa = float(data.get('gpa'))
        attendance = float(data.get('attendance'))
        backlogs = int(data.get('backlogs'))
        study_hours = float(data.get('study_hours'))
        
        # Predict using existing model
        prob = predict_dropout(gpa, attendance, backlogs, study_hours)
        
        # Determine risk level
        if prob < 40:
            risk_level = 'Low'
        elif prob < 70:
            risk_level = 'Medium'
        else:
            risk_level = 'High'
            
        # Save to Database
        student = Student(
            gpa=gpa,
            attendance=attendance,
            backlogs=backlogs,
            study_hours=study_hours,
            dropout_probability=prob,
            risk_level=risk_level
        )
        db.session.add(student)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'probability': prob,
            'risk_level': risk_level,
            'student_id': student.id
        })
        
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/students', methods=['GET'])
def get_students():
    try:
        students = Student.query.order_by(Student.created_at.desc()).all()
        return jsonify([student.to_dict() for student in students])
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)
