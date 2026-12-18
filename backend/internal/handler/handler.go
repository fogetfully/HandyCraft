package handler

import (
	"backend/internal/config"
	"backend/internal/usecase"
	"net/http"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	uc  *usecase.Usecase
	cfg *config.Config
}

type CreatePublicationRequest struct {
	Type   string `json:"type" binding:"required,oneof=idea order product"`
	Status string `json:"status" binding:"omitempty,oneof=draft active"`
	Title  string `json:"title" binding:"omitempty,max=100"`
}

var demoPublications = []gin.H{
	{
		"id": 1, "type": "idea", "author": gin.H{"id": 3, "name": "Игорь Бельский"},
		"title": "Подставка под книгу из дуба", "description": "Складная подставка из одного куска дерева. Думаю добавить узорную резьбу — какой орнамент вам нравится?",
		"images": []gin.H{{"id": 1, "url": "https://picsum.photos/seed/handycraft-bookstand/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 18, "commentsCount": 4, "createdAt": "2026-12-06T10:00:00Z",
	},
	{
		"id": 2, "type": "product", "author": gin.H{"id": 2, "name": "Марина Ветрова"},
		"title": "Шерстяные носки из мериноса", "description": "Мягкие носки ручной вязки, молочный цвет с серой полоской. Размер 36–38.",
		"width": 800, "height": 600,
		"status": "active", "likesCount": 12, "commentsCount": 3, "createdAt": "2026-12-05T16:30:00Z",
		"price": 1200, "quantity": 8, "inStock": true,
	},
	{
		"id": 3, "type": "order", "author": gin.H{"id": 1, "name": "Анна Соколова"},
		"title": "Плед крупной вязки, 130×180 см", "description": "Ищу мастера, который свяжет мягкий плед в графитовом или тёмно-зелёном цвете.",
		"images": []gin.H{{"id": 3, "url": "https://picsum.photos/seed/handycraft-blanket/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 7, "commentsCount": 2, "createdAt": "2026-12-04T11:20:00Z",
		"desiredDeadline": "2026-12-25", "desiredPayment": 6000,
	},
	{
		"id": 4, "type": "product", "author": gin.H{"id": 3, "name": "Игорь Бельский"},
		"title": "Кожаный картхолдер ручной работы", "description": "Натуральная кожа, седельный шов вощёной нитью. Вмещает до шести карт.",
		"images": []gin.H{{"id": 4, "url": "https://picsum.photos/seed/handycraft-cardholder/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 24, "commentsCount": 3, "createdAt": "2026-12-03T09:10:00Z",
		"price": 2800, "quantity": 3, "inStock": true,
	},
	{
		"id": 5, "type": "idea", "author": gin.H{"id": 2, "name": "Марина Ветрова"},
		"title": "Натуральное окрашивание пряжи", "description": "Попробовала покрасить шерсть луковой шелухой — получился красивый тёплый золотистый оттенок.",
		"images": []gin.H{{"id": 5, "url": "https://picsum.photos/seed/handycraft-yarn/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 31, "commentsCount": 6, "createdAt": "2026-12-02T18:05:00Z",
	},
	{
		"id": 6, "type": "product", "author": gin.H{"id": 1, "name": "Анна Соколова"},
		"title": "Набор вышитых открыток", "description": "Пять открыток на крафтовой бумаге с вышивкой: лисы, грибы и ёжики. Конверты в комплекте.",
		"images": []gin.H{{"id": 6, "url": "https://picsum.photos/seed/handycraft-cards/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 9, "commentsCount": 2, "createdAt": "2026-12-01T14:45:00Z",
		"price": 900, "quantity": 12, "inStock": true,
	},
	{
		"id": 7, "type": "order", "author": gin.H{"id": 2, "name": "Марина Ветрова"},
		"title": "Шкатулка для крючков и спиц", "description": "Нужна деревянная шкатулка с отделениями для инструментов разной длины. Предпочтительно ясень или берёза.",
		"images": []gin.H{{"id": 7, "url": "https://picsum.photos/seed/handycraft-box/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 5, "commentsCount": 2, "createdAt": "2026-11-30T13:00:00Z",
		"desiredDeadline": nil, "desiredPayment": 4000,
	},
	{
		"id": 8, "type": "product", "author": gin.H{"id": 2, "name": "Марина Ветрова"},
		"title": "Мягкий снуд из альпаки", "description": "Двойной снуд из альпаки с шёлком. Тёплый, лёгкий и очень мягкий — остался один экземпляр.",
		"images": []gin.H{{"id": 8, "url": "https://picsum.photos/seed/handycraft-snood/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 21, "commentsCount": 4, "createdAt": "2026-11-29T10:20:00Z",
		"price": 3200, "quantity": 1, "inStock": true,
	},
	{
		"id": 9, "type": "idea", "author": gin.H{"id": 1, "name": "Анна Соколова"},
		"title": "Вышивка портрета любимого питомца", "description": "Хочу попробовать вышивать гладью портреты по фотографиям. Какой формат был бы удобнее?",
		"images": []gin.H{{"id": 9, "url": "https://picsum.photos/seed/handycraft-embroidery/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 27, "commentsCount": 5, "createdAt": "2026-11-28T19:00:00Z",
	},
	{
		"id": 10, "type": "product", "author": gin.H{"id": 3, "name": "Игорь Бельский"},
		"title": "Разделочная доска из ореха", "description": "Орех, пропитка льняным маслом и воском. Размер 40×22 см, толщина 3 см.",
		"images": []gin.H{{"id": 10, "url": "https://picsum.photos/seed/handycraft-board/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 15, "commentsCount": 1, "createdAt": "2026-11-27T08:00:00Z",
		"price": 2400, "quantity": 0, "inStock": false,
	},
	{
		"id": 11, "type": "order", "author": gin.H{"id": 1, "name": "Анна Соколова"},
		"title": "Свитер для таксы, горчичный цвет", "description": "Нужен мягкий тёплый свитер для таксы. Мерки и референс пришлю мастеру.",
		"images": []gin.H{{"id": 11, "url": "https://picsum.photos/seed/handycraft-dog-sweater/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 7, "commentsCount": 6, "createdAt": "2026-11-26T09:15:00Z",
		"desiredDeadline": "2026-12-20", "desiredPayment": 3500,
	},
	{
		"id": 12, "type": "idea", "author": gin.H{"id": 3, "name": "Игорь Бельский"},
		"title": "Кожаный чехол для блокнота", "description": "Планирую делать чехлы для блокнотов A5 со сменным блоком и тиснением на заказ.",
		"images": []gin.H{{"id": 12, "url": "https://picsum.photos/seed/handycraft-notebook/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 11, "commentsCount": 2, "createdAt": "2026-11-25T15:40:00Z",
	},
	{
		"id": 13, "type": "product", "author": gin.H{"id": 2, "name": "Марина Ветрова"},
		"title": "Вязаный зайчик в свитере", "description": "Игрушка ручной работы высотой 22 см, с мягким наполнителем.",
		"images": []gin.H{{"id": 13, "url": "https://picsum.photos/seed/handycraft-bunny/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 19, "commentsCount": 5, "createdAt": "2026-11-24T11:00:00Z",
		"price": 1800, "quantity": 2, "inStock": true,
	},
	{
		"id": 14, "type": "order", "author": gin.H{"id": 1, "name": "Анна Соколова"},
		"title": "Монограмма на льняной скатерти", "description": "Нужно вышить две буквы в углу скатерти. Цвет нитей и сроки обсудим.",
		"images": []gin.H{{"id": 14, "url": "https://picsum.photos/seed/handycraft-tablecloth/800/600", "width": 800, "height": 600}},
		"status": "active", "likesCount": 1, "commentsCount": 0, "createdAt": "2026-11-23T12:10:00Z",
		"desiredDeadline": nil, "desiredPayment": nil,
	},
}

// notImplemented - заглушка для необъявленных обработчиков роутов
func notImplemented(c *gin.Context) {
	writeProblem(c, Problem{
		Title:  "Метод ещё не реализован",
		Status: http.StatusNotImplemented,
	})
}

func RegisterRoutes(
	router *gin.Engine,
	uc *usecase.Usecase,
	cfg *config.Config,
) {
	h := &Handler{
		uc:  uc,
		cfg: cfg,
	}

	// Включаем обработку неподдерживаемых HTTP-методов.
	router.HandleMethodNotAllowed = true

	// Обработка несуществующих маршрутов.
	router.NoRoute(func(c *gin.Context) {
		writeProblem(c, Problem{
			Title:  "Маршрут не найден",
			Status: http.StatusNotFound,
		})
	})

	// Обработка неподдерживаемых HTTP-методов.
	router.NoMethod(func(c *gin.Context) {
		writeProblem(c, Problem{
			Title:  "HTTP-метод не поддерживается",
			Status: http.StatusMethodNotAllowed,
		})
	})

	// Версии API. Для поддержки нескольких версий нужно зарегистрировать роуты каждой версии.
	apiV1 := router.Group("/api/v1")
	apiVersion := apiV1 // здесь можно поменять версию на нужную, чтобы у каждого роута не менять версию отдельно

	auth := apiVersion.Group("/auth")
	users := apiVersion.Group("/users")
	publications := apiVersion.Group("/posts")
	comments := apiVersion.Group("/comments")
	dialogs := apiVersion.Group("/dialogs")
	reviews := apiVersion.Group("/reviews")
	//images := apiVersion.Group("/images")

	// Routes - подробные описание каждого смотри в контракте
	// Auth
	auth.POST("/register", notImplemented)               // Регистрация - Создаёт учётную запись и отправляет письмо со ссылкой подтверждения email. Вход невозможен до подтверждения.
	auth.POST("/verify-email", notImplemented)           // Подтверждение email по токену из письма.
	auth.POST("/resend-verification", notImplemented)    // Повторная отправка письма подтверждения. Всегда отвечает 204, чтобы не раскрывать, есть ли такой email в системе.
	auth.POST("/login", notImplemented)                  // Вход - Возвращает короткоживущий access-токен в теле ответа. [...]
	auth.POST("/refresh", notImplemented)                // Обновление access-токена - Использует cookie refreshToken, выдаёт новый access-токен и ротирует refresh-токен (старый становится недействительным).
	auth.POST("/logout", notImplemented)                 // Выход - Отзывает refresh-токен и очищает cookie.
	auth.POST("/password-reset", notImplemented)         // Запрос на восстановление пароля - Отправляет письмо со ссылкой на сброс. Всегда отвечает 204.
	auth.POST("/password-reset/confirm", notImplemented) // Установка нового пароля по токену из письма - После успеха все refresh-токены пользователя отзываются.

	// Users
	users.GET("/me", notImplemented)           // Мой профиль.
	users.PATCH("/me", notImplemented)         // Редактирование своего профиля.
	users.DELETE("/me", notImplemented)        // Удаление своего профиля - Каскадно удаляет публикации, диалоги и отзывы пользователя.
	users.GET("/me/bookmarks", notImplemented) // Мои закладки.
	users.GET("/:userId", notImplemented)      // Публичный профиль пользователя.
	users.PATCH("/:userId", notImplemented)    // Редактирование полей пользователя (админ).
	users.DELETE("/:userId", notImplemented)   // Удаление пользователя (админ) - Каскадно удаляет его публикации, диалоги и отзывы.

	users.GET("/:userId/posts", h.listUserPublications) // Пока доступен только гостевой просмотр.
	// GET /users/{userID}/reviews - роут в группе Reviews.

	// Images
	apiVersion.POST("/images", notImplemented) // Загрузка изображения - Единственный способ загрузить файл. Возвращённый id затем указывается в avatarId, imageIds публикации или сообщения. Допустимые форматы: JPEG, PNG, WebP; не более 10 МБ. Изображения, не прикреплённые ни к чему в течение суток, удаляются сервером.

	// Publications
	publications.GET("", h.listPublications)
	publications.POST("", h.createPublication)
	publications.GET("/:postId", h.publicationByID)          // возвращает демо-публикацию с ID 1
	publications.PATCH("/:postId", notImplemented)           // Редактирование публикации (автор или админ) - Частичное обновление. Тип менять нельзя. [...] -> [см. правила смены статуса]
	publications.DELETE("/:postId", notImplemented)          // Удаление публикации (автор или админ) - Каскадно удаляет комментарии, закладки, лайки и диалоги, связанные с публикацией.
	publications.PUT("/:postId/like", notImplemented)        // Поставить лайк - Идемпотентно, повторный вызов ничего не меняет.
	publications.DELETE("/:postId/like", notImplemented)     // Убрать лайк - Идемпотентно.
	publications.PUT("/:postId/bookmark", notImplemented)    // Добавить в закладки - Идемпотентно. В закладки можно добавить публикацию любого типа.
	publications.DELETE("/:postId/bookmark", notImplemented) // Убрать из закладок.

	// Comments
	publications.GET("/:postId/comments", notImplemented)  // Комментарии публикации - Без parentId возвращает комментарии верхнего уровня. С parentId возвращает прямые ответы на этот комментарий. Так строится дерево с любой глубиной: клиент подгружает ответы по repliesCount. [...]
	publications.POST("/:postId/comments", notImplemented) // Оставить комментарий или ответ - Комментировать можно только публикации со статусом active и archived. Картинки в комментариях не поддерживаются.
	comments.PATCH("/:commentId", notImplemented)          // Редактирование комментария (автор или админ).
	comments.DELETE("/:commentId", notImplemented)         // Удаление комментария (автор или админ).

	// Dialogs
	publications.POST("/:postId/dialogs", notImplemented) // Откликнуться на заказ или купить товар - Атомарно создаёт диалог и первое сообщение (сопроводительное). Для заказа это отклик мастера, для товара это покупка; для идеи вызов недопустим. [...] -> [см. условия]
	dialogs.GET("", notImplemented)                       // Мои диалоги - Сортировка по времени последней активности, от новых к старым.
	dialogs.GET("/:dialogId", notImplemented)             // Диалог по id.
	dialogs.DELETE("/:dialogId", notImplemented)          // Удалить диалог - Может любой из участников. Диалог удаляется у обоих вместе с сообщениями.
	dialogs.GET("/:dialogId/messages", notImplemented)    // История сообщений - От новых к старым. Для подгрузки старых сообщений передаётся nextCursor предыдущей страницы.
	dialogs.POST("/:dialogId/messages", notImplemented)   // Отправить сообщение - Нужно хотя бы одно из content или imageIds. Собеседнику доставляется событие message.created по SSE.
	dialogs.POST("/:dialogId/read", notImplemented)       // Отметить сообщения прочитанными - Помечает прочитанными все сообщения собеседника с id не больше upToMessageId и пересчитывает unreadCount. [...]
	dialogs.POST("/:dialogId/completion", notImplemented) // Подтвердить завершение заказа или сделки - Подтверждение от своего имени, идемпотентно. [...]

	// Reviews
	users.GET("/:userId/reviews", notImplemented)      // Отзывы о пользователе - Страница отзывов субъекта. В каждом отзыве есть название заказа или товара, текст и автор.
	dialogs.POST("/:dialogId/reviews", notImplemented) // Оставить отзыв собеседнику - Доступно участнику диалога после того, как диалог завершён обоими. Объект отзыва это собеседник. Один отзыв от каждого участника на один диалог (повтор даёт 409).
	reviews.PATCH("/:reviewId", notImplemented)        // редактирование отзыва (автор или админ)
	reviews.DELETE("/:reviewId", notImplemented)       // Удаление отзыва (автор или админ)

	// Realtime
	apiVersion.GET("/events", notImplemented) // Поток событий реального времени (SSE) - Долгоживущее соединение text/event-stream. Одно соединение на вкладку, события только для текущего пользователя. [...]
}

// health - состояние сервиса
//func health(c *gin.Context) {
//	c.JSON(http.StatusOK, gin.H{"status": "ok"})
//}

// Publications
// listPublications - лента публикаций - возвращает только публикации со статусом active, от новых к старым. Без фильтров отдаются все типы. Фильтр city сравнивается с городом автора публикации.
// После отключения демо замените тело listPublications одной строкой.
// Ноль означает общую ленту, без ограничения по автору.
//
//	h.servePublications(c, 0)
func (h *Handler) listPublications(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"items":      demoPublications,
		"nextCursor": nil,
	})
}

// publicationByID - публикация по Id - черновик виден только автору и админу, остальным отвечает 404.
// После отключения демо тело publicationByID для гостя будет таким.
//
//	id, ok := readPathID(c, "postId")
//	if !ok {
//		return
//	}
//	publication, err := h.uc.PublicationByID(c.Request.Context(), id)
//	if err != nil {
//		writePublicationError(c, err)
//		return
//	}
//	c.JSON(http.StatusOK, publication)
func (h *Handler) publicationByID(c *gin.Context) {
	id := c.Param("postId")
	// mock
	// Возвращаем ошибку, если публикация не найдена.
	if id != "1" {
		writeProblem(c, Problem{
			Title:  "Публикация не найдена",
			Status: http.StatusNotFound,
		})
		return
	}

	c.JSON(http.StatusOK, demoPublications[0])
}

// createPublication - создание публикации - тип определяется полем type и после создания не меняется. Поле status по умолчанию active. Для draft обязателен только type, остальные поля можно не заполнять. Для active обязательны title и, для товара, quantity.
// Будущее тело createPublication. Для подключения добавьте импорт "backend/internal/model".
// Предполагается, что middleware проверит токен и положит ID типа int64 в Gin под ключом "userID".
// Согласуйте ключ и тип с автором middleware. Пока вместо этого кода работает мок ниже.
//
//	authorID := c.GetInt64("userID")
//	if authorID <= 0 {
//		writeProblem(c, Problem{Status: http.StatusUnauthorized, Title: "Требуется авторизация"})
//		return
//	}
//	var input model.NewPublication
//	if err := c.ShouldBindJSON(&input); err != nil {
//		writeJSONBindError(c, err, nil)
//		return
//	}
//	// Usecase проверяет поля, а Storage сохраняет публикацию и её вложения вместе.
//	publication, err := h.uc.CreatePublication(c.Request.Context(), authorID, input)
//	if err != nil {
//		writePublicationError(c, err)
//		return
//	}
//	c.JSON(http.StatusCreated, publication)
func (h *Handler) createPublication(c *gin.Context) {
	// mock
	var request CreatePublicationRequest
	// Проверяем тело запроса и обрабатываем ошибки.
	if err := c.ShouldBindJSON(&request); err != nil {
		writeJSONBindError(c, err, map[string]string{
			"Type":   "type",
			"Status": "status",
			"Title":  "title",
		})
		return
	}
	if request.Status == "" {
		request.Status = "active"
	}

	// Проверяем наличие названия у активной публикации.
	if request.Status == "active" && request.Title == "" {
		writeProblem(c, Problem{
			Title:  "Для активной публикации обязательно название",
			Status: http.StatusUnprocessableEntity,
			Code:   "validation_failed",
			Errors: []FieldError{
				{
					Field:   "title",
					Message: "Обязательное поле",
				},
			},
		})
		return
	}

	// mock
	c.JSON(http.StatusCreated, gin.H{
		"id":    2,
		"title": request.Title,
	})
}
