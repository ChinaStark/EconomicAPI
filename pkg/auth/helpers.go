package auth

import (
	"context"
	"errors"
	"strconv"

	"github.com/rasadov/EcommerceAPI/pkg/contextkeys"
)

func GetUserId(ctx context.Context, abort bool) string {
	userId, err := GetUserIdInt(ctx, abort)
	if err != nil {
		return ""
	}
	return strconv.Itoa(userId)
}

func GetUserIdInt(ctx context.Context, abort bool) (int, error) {
	accountId, ok := ctx.Value(contextkeys.UserIDKey).(uint64)
	if !ok {
		return 0, errors.New("UserId not found in context")
	}
	return int(accountId), nil
}
