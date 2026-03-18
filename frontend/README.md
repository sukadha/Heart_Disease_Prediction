# Heart Disease Risk Prediction App

## Setup Instructions

1. Create your React project (if not done):
   ```
   npm create vite@latest heart -- --template react
   cd heart
   npm install
   ```

2. Replace `src/App.jsx` and `src/App.css` with the provided files.

3. Run:
   ```
   npm run dev
   ```

---

## How the Prediction Works

The app uses a **rule-based scoring engine** modeled on the Cleveland Heart Disease dataset patterns.

Each input field contributes a risk score:

| Factor              | Points |
|---------------------|--------|
| Age ≥60             | +3     |
| Typical Angina      | +3     |
| BP ≥160             | +3     |
| Cholesterol ≥300    | +3     |
| Exercise Angina=Yes | +3     |
| Oldpeak ≥3          | +3     |
| Downsloping slope   | +3     |
| Fixed Thal defect   | +3     |
| Low Max HR (<60%)   | +3     |
| ... and more        |        |

**Total max = 32 points**
- Score ≥ 10 → **Heart Disease = 1 (Positive)**
- Score < 10 → **Heart Disease = 0 (Negative)**

### Risk Levels
| Score | Level        |
|-------|--------------|
| <5    | Low          |
| 5–9   | Low-Moderate |
| 10–14 | Moderate     |
| 15–19 | High         |
| ≥20   | Critical     |

---

## Dataset Columns (from heart_disease_500.csv)

`id, age, gender, chest_pain_type, resting_bp, cholesterol,`
`fasting_blood_sugar, resting_ecg, max_heart_rate, exercise_angina,`
`oldpeak, slope, thal, heart_disease`

**Target column:** `heart_disease` → 0 = No Disease, 1 = Disease

---

## Example Rows

```
id     | age | gender | chest_pain_type     | resting_bp | cholesterol | ... | heart_disease
47737  | 33  | Male   | Non-Anginal Pain    | 133        | 576         | ... | 1
28174  | 25  | Male   | Typical Angina      | 122        | 514         | ... | 0
```

---

## Screen Flow

1. **Login Screen** — Enter name and email → "Enter System"
2. **Prediction Form** — Fill 12 medical fields → "Predict Heart Disease Risk"
3. **Result** — Shows Positive/Negative, risk percentage, bar, and contributing factors

---

## Notes
- This is an **educational/demo tool**, not a medical device.
- Always consult a qualified cardiologist for actual diagnosis.
- Background image is loaded from the provided URL.