package model

import "encoding/json"

// Optional хранит одно поле входящего PATCH-запроса. T — тип значения поля,
// например string для описания или int для остатка товара.
//
// Если ключ отсутствует в JSON, Go не вызывает UnmarshalJSON для этого поля.
// Поэтому для каждого запроса создаём новую структуру с Present == false.
// Само поле объявляем как Optional[T] без указателя, чтобы метод получил и null.
type Optional[T any] struct {
	Present bool // Клиент передал поле, в том числе со значением null.
	Value   *T   // При Present == true указатель nil означает явный null.
}

// UnmarshalJSON вызывается при разборе значения поля. Получатель — указатель,
// чтобы записать результат прямо в структуру запроса.
func (o *Optional[T]) UnmarshalJSON(data []byte) error {
	// Передаём адрес указателя. Для null он останется nil, а для обычного
	// значения (даже 0 или пустой строки) Go выделит память под T.
	var value *T
	if err := json.Unmarshal(data, &value); err != nil {
		return err
	}

	// Обновляем поле только после успешного разбора JSON.
	o.Present = true
	o.Value = value
	return nil
}
