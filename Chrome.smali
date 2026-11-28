.class public Lcom/tamildub/app/Chrome;
.super Landroid/webkit/WebChromeClient;
.source "Chrome.java"


.field public a:Lcom/tamildub/app/MainActivity;

.field public cb:Landroid/webkit/WebChromeClient$CustomViewCallback;


.method public constructor <init>(Lcom/tamildub/app/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Landroid/webkit/WebChromeClient;-><init>()V

    iput-object p1, p0, Lcom/tamildub/app/Chrome;->a:Lcom/tamildub/app/MainActivity;

    return-void
.end method

.method public onShowCustomView(Landroid/view/View;Landroid/webkit/WebChromeClient$CustomViewCallback;)V
    .locals 3

    iget-object v0, p0, Lcom/tamildub/app/Chrome;->a:Lcom/tamildub/app/MainActivity;

    iget-object v1, v0, Lcom/tamildub/app/MainActivity;->custom:Landroid/view/View;

    if-eqz v1, :ok

    invoke-interface {p2}, Landroid/webkit/WebChromeClient$CustomViewCallback;->onCustomViewHidden()V

    return-void

    :ok
    iput-object p1, v0, Lcom/tamildub/app/MainActivity;->custom:Landroid/view/View;

    iput-object p2, p0, Lcom/tamildub/app/Chrome;->cb:Landroid/webkit/WebChromeClient$CustomViewCallback;

    iget-object v1, v0, Lcom/tamildub/app/MainActivity;->root:Landroid/widget/FrameLayout;

    invoke-virtual {v1, p1}, Landroid/view/ViewGroup;->addView(Landroid/view/View;)V

    iget-object v1, v0, Lcom/tamildub/app/MainActivity;->web:Landroid/webkit/WebView;

    const/16 v2, 0x8

    invoke-virtual {v1, v2}, Landroid/view/View;->setVisibility(I)V

    const/4 v2, 0x6

    invoke-virtual {v0, v2}, Landroid/app/Activity;->setRequestedOrientation(I)V

    invoke-virtual {v0}, Landroid/app/Activity;->getWindow()Landroid/view/Window;

    move-result-object v1

    invoke-virtual {v1}, Landroid/view/Window;->getDecorView()Landroid/view/View;

    move-result-object v1

    const/16 v2, 0x1706

    invoke-virtual {v1, v2}, Landroid/view/View;->setSystemUiVisibility(I)V

    return-void
.end method

.method public onHideCustomView()V
    .locals 3

    iget-object v0, p0, Lcom/tamildub/app/Chrome;->a:Lcom/tamildub/app/MainActivity;

    iget-object v1, v0, Lcom/tamildub/app/MainActivity;->custom:Landroid/view/View;

    if-eqz v1, :done

    iget-object v2, v0, Lcom/tamildub/app/MainActivity;->root:Landroid/widget/FrameLayout;

    invoke-virtual {v2, v1}, Landroid/view/ViewGroup;->removeView(Landroid/view/View;)V

    const/4 v1, 0x0

    iput-object v1, v0, Lcom/tamildub/app/MainActivity;->custom:Landroid/view/View;

    iget-object v1, v0, Lcom/tamildub/app/MainActivity;->web:Landroid/webkit/WebView;

    const/4 v2, 0x0

    invoke-virtual {v1, v2}, Landroid/view/View;->setVisibility(I)V

    const/4 v2, -0x1

    invoke-virtual {v0, v2}, Landroid/app/Activity;->setRequestedOrientation(I)V

    invoke-virtual {v0}, Landroid/app/Activity;->getWindow()Landroid/view/Window;

    move-result-object v1

    invoke-virtual {v1}, Landroid/view/Window;->getDecorView()Landroid/view/View;

    move-result-object v1

    const/4 v2, 0x0

    invoke-virtual {v1, v2}, Landroid/view/View;->setSystemUiVisibility(I)V

    iget-object v1, p0, Lcom/tamildub/app/Chrome;->cb:Landroid/webkit/WebChromeClient$CustomViewCallback;

    if-eqz v1, :done

    invoke-interface {v1}, Landroid/webkit/WebChromeClient$CustomViewCallback;->onCustomViewHidden()V

    const/4 v1, 0x0

    iput-object v1, p0, Lcom/tamildub/app/Chrome;->cb:Landroid/webkit/WebChromeClient$CustomViewCallback;

    :done
    return-void
.end method
