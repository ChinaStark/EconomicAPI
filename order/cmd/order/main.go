package main

import (
	"context"
	"log"
	"time"

	"github.com/IBM/sarama"
	"github.com/rasadov/EcommerceAPI/order/config"
	"github.com/rasadov/EcommerceAPI/order/internal"
	"github.com/tinrab/retry"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func main() {
	var repository internal.Repository

	producer, err := sarama.NewAsyncProducer([]string{config.BootstrapServers}, nil)
	if err != nil {
		log.Println(err)
	}
	defer func(producer sarama.AsyncProducer) {
		err := producer.Close()
		if err != nil {
			log.Println(err)
		}
	}(producer)

	retry.ForeverSleep(2*time.Second, func(_ int) (err error) {
		db, err := gorm.Open(postgres.Open(config.DatabaseUrl), &gorm.Config{})
		if err != nil {
			log.Println(err)
		}
		repository, err = internal.NewPostgresRepository(db)
		if err != nil {
			log.Println(err)
		}
		return
	})
	defer repository.Close()
	log.Println("Listening on port 8080...")
	service := internal.NewOrderService(repository, producer)

	// Background job: cancel expired pending orders every 30 seconds (backup sweep)
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			n, err := service.CancelExpiredOrders(context.Background(), 30*time.Minute)
			if err != nil {
				log.Printf("Error cancelling expired orders: %v\n", err)
			} else if n > 0 {
				log.Printf("Cancelled %d expired order(s)\n", n)
			}
		}
	}()

	log.Fatal(internal.ListenGRPC(service, config.AccountUrl, config.ProductUrl, 8080))
}
