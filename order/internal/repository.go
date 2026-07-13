package internal

import (
	"context"
	"log"
	"time"

	"github.com/rasadov/EcommerceAPI/order/models"
	"gorm.io/gorm"
)

type Repository interface {
	Close()
	PutOrder(ctx context.Context, order *models.Order) error
	GetOrdersForAccount(ctx context.Context, accountId uint64) ([]*models.Order, error)
	UpdateOrderPaymentStatus(ctx context.Context, orderId uint64, status string) error
	CancelExpiredOrders(ctx context.Context, olderThan time.Duration) (int64, error)
}

type postgresRepository struct {
	db *gorm.DB
}

func NewPostgresRepository(db *gorm.DB) (Repository, error) {
	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}

	err = sqlDB.Ping()
	if err != nil {
		return nil, err
	}

	err = db.AutoMigrate(&models.Order{}, &models.ProductsInfo{})
	if err != nil {
		return nil, err
	}

	return &postgresRepository{db}, nil
}

func (repository *postgresRepository) Close() {
	sqlDB, err := repository.db.DB()
	if err == nil {
		err = sqlDB.Close()
		if err != nil {
			log.Println("Error closing postgres repository")
			log.Println(err)
		}
	}
}

func (repository *postgresRepository) PutOrder(ctx context.Context, order *models.Order) error {
	tx := repository.db.WithContext(ctx).Begin()

	err := tx.WithContext(ctx).Create(&order).Error
	if err != nil {
		tx.Rollback()
		return err
	}

	for _, product := range order.Products {
		orderedProduct := models.ProductsInfo{
			OrderID:   order.ID,
			ProductID: product.ID,
			Quantity:  int(product.Quantity),
		}
		err = tx.Create(&orderedProduct).Error
		if err != nil {
			tx.Rollback()
			return err
		}
	}
	if err = tx.Commit().Error; err != nil {
		return err
	}

	return nil
}

func (repository *postgresRepository) GetOrdersForAccount(ctx context.Context, accountId uint64) ([]*models.Order, error) {
	var orders []*models.Order
	err := repository.db.WithContext(ctx).
		Table("orders").
		Select("id, created_at, account_id, total_price::float8 as total_price, CASE WHEN payment_status = '' OR payment_status IS NULL THEN 'paid' ELSE payment_status END as payment_status").
		Where("account_id = ?", accountId).
		Order("id").
		Find(&orders).Error
	if err != nil {
		return nil, err
	}

	if len(orders) == 0 {
		return orders, nil
	}

	var orderIDs []uint
	for _, o := range orders {
		orderIDs = append(orderIDs, o.ID)
	}

	var productsInfos []models.ProductsInfo
	err = repository.db.WithContext(ctx).
		Where("order_id IN ?", orderIDs).
		Find(&productsInfos).Error
	if err != nil {
		return nil, err
	}

	productsMap := make(map[uint][]*models.OrderedProduct)
	for _, pi := range productsInfos {
		productsMap[pi.OrderID] = append(productsMap[pi.OrderID], &models.OrderedProduct{
			ID:       pi.ProductID,
			Quantity: uint32(pi.Quantity),
		})
	}

	for _, o := range orders {
		o.Products = productsMap[o.ID]
	}

	return orders, nil
}

func (repository *postgresRepository) UpdateOrderPaymentStatus(ctx context.Context, orderId uint64, status string) error {
	return repository.db.WithContext(ctx).Model(&models.Order{}).
		Where("id = ?", orderId).
		Update("payment_status", status).Error
}

func (repository *postgresRepository) CancelExpiredOrders(ctx context.Context, olderThan time.Duration) (int64, error) {
	cutoff := time.Now().UTC().Add(-olderThan)
	result := repository.db.WithContext(ctx).Model(&models.Order{}).
		Where("payment_status = ? AND created_at < ?", "pending", cutoff).
		Update("payment_status", "cancelled")
	return result.RowsAffected, result.Error
}
