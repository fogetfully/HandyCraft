import "./CityFilter.css";

type CityFilterProps = {
  cities: string[];
  value: string;
  onChange: (value: string) => void;
};

export default function CityFilter({
  cities,
  value,
  onChange,
}: CityFilterProps) {
  return (
    <label className="city-filter">
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Все города</option>
        {cities.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
      </select>
    </label>
  );
}
