import { useState } from 'react';
import type { DietGoal, DietGuidance, DietType } from '@tastechef/shared';
import { useStore } from '../state';
import { DietPicker } from '../components/DietPicker';
import { Button, Field, Switch } from '../components/ui';
import { ArrowLeftIcon, BowlIcon, FlameIcon, LeafIcon, SparkIcon } from '../icons';

const GOALS: Array<{ id: DietGoal; label: string; description: string; icon: typeof FlameIcon }> = [
  { id: 'eat_healthier', label: 'Eat healthier', description: 'Balanced, whole-food plates', icon: LeafIcon },
  { id: 'lose_weight', label: 'Lose weight', description: 'Lighter, protein-forward meals', icon: FlameIcon },
  { id: 'build_muscle', label: 'Build muscle', description: 'Higher protein and energy', icon: SparkIcon },
  { id: 'maintain', label: 'Maintain', description: 'Everyday balanced cooking', icon: BowlIcon },
];

export function Onboarding({ onOpenAuth }: { onOpenAuth: () => void }) {
  const { state, updateProfile, completeOnboarding } = useStore();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name);
  const [diets, setDiets] = useState<DietType[]>(state.profile.dietTypes);
  const [customDiets, setCustomDiets] = useState<DietGuidance[]>(state.profile.customDiets);
  const [goal, setGoal] = useState<DietGoal>(state.profile.dietGoal);
  const [assumeStaples, setAssumeStaples] = useState(state.profile.assumeStaples);
  const [calorieTarget, setCalorieTarget] = useState(
    state.profile.calorieTarget ? String(state.profile.calorieTarget) : '',
  );

  const changeDiets = (next: DietType[]) => {
    setDiets(next);
    updateProfile({ dietTypes: next });
  };

  const changeCustomDiets = (next: DietGuidance[]) => {
    setCustomDiets(next);
    updateProfile({ customDiets: next });
  };

  const finish = () => {
    updateProfile({
      name: name.trim(),
      dietTypes: diets.length > 0 ? diets : ['omnivore'],
      customDiets,
      dietGoal: goal,
      assumeStaples,
      calorieTarget: calorieTarget ? Number(calorieTarget) : null,
    });
    completeOnboarding();
  };

  return (
    <div className="onboarding">
      <div className="onboarding-top">
        {step > 0 ? (
          <button type="button" className="onboarding-back" onClick={() => setStep(step - 1)} aria-label="Back">
            <ArrowLeftIcon size={20} />
          </button>
        ) : (
          <span className="brand-mark">
            <BowlIcon size={18} /> TasteChef
          </span>
        )}
        <div className="progress-dots" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((index) => (
            <span key={index} className={index <= step ? 'is-done' : ''} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <div className="onboarding-body">
          <div className="onboarding-art" aria-hidden>
            <span className="art-ring" />
            <BowlIcon size={74} />
            <span className="art-spark art-spark-1"><SparkIcon size={20} /></span>
            <span className="art-spark art-spark-2"><LeafIcon size={18} /></span>
          </div>
          <p className="eyebrow">A private chef, in your pocket</p>
          <h1 className="display onboarding-title">
            Cook well with
            <br />
            <em>what you already have.</em>
          </h1>
          <p className="lede">
            TasteChef is a fully offline recipe engine. It reads your pantry, respects your diet,
            and learns the textures you love — no account, no cloud, no waiting.
          </p>
          <Field
            label="What should I call you?"
            placeholder="Your name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              updateProfile({ name: event.target.value });
            }}
            autoComplete="given-name"
            enterKeyHint="next"
          />
        </div>
      )}

      {step === 1 && (
        <div className="onboarding-body">
          <p className="eyebrow">Step two</p>
          <h1 className="display onboarding-title">
            How do you
            <br />
            <em>like to eat?</em>
          </h1>
          <p className="lede">Pick as many as apply. Safety rules always win.</p>
          <DietPicker
            dietTypes={diets}
            customDiets={customDiets}
            onChange={changeDiets}
            onCustomDietsChange={changeCustomDiets}
          />
        </div>
      )}

      {step === 2 && (
        <div className="onboarding-body">
          <p className="eyebrow">Last one</p>
          <h1 className="display onboarding-title">
            What are you
            <br />
            <em>cooking for?</em>
          </h1>
          <div className="goal-list">
            {GOALS.map(({ id, label, description, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`goal-card ${goal === id ? 'is-active' : ''}`}
                onClick={() => {
                  setGoal(id);
                  updateProfile({ dietGoal: id });
                }}
              >
                <span className="goal-icon"><Icon size={22} /></span>
                <span className="goal-copy">
                  <strong>{label}</strong>
                  <span>{description}</span>
                </span>
                <span className={`goal-radio ${goal === id ? 'is-on' : ''}`} />
              </button>
            ))}
          </div>
          <Field
            label="Daily calorie target (optional)"
            placeholder="e.g. 2000"
            inputMode="numeric"
            value={calorieTarget}
            onChange={(event) => {
              const next = event.target.value.replace(/[^0-9]/g, '');
              setCalorieTarget(next);
              updateProfile({ calorieTarget: next ? Number(next) : null });
            }}
          />
          <div className="card compact">
            <Switch
              checked={assumeStaples}
              onChange={(next) => {
                setAssumeStaples(next);
                updateProfile({ assumeStaples: next });
              }}
              label="Assume basic staples"
              description="Salt, pepper, olive oil, water and sugar are always available."
            />
          </div>
        </div>
      )}

      <div className="onboarding-actions">
        <Button
          className="full-width"
          onClick={() => (step < 2 ? setStep(step + 1) : finish())}
        >
          {step < 2 ? 'Continue' : 'Start cooking'}
          <ArrowLeftIcon size={18} className="flip" />
        </Button>
        {step === 0 && (
          <>
            <button type="button" className="text-button" onClick={onOpenAuth}>
              Already have an account? Sign in
            </button>
            <button type="button" className="text-button" onClick={() => setStep(2)}>
              Skip the setup
            </button>
          </>
        )}
      </div>
    </div>
  );
}
