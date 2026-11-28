.class public Lcom/tamildub/app/DubClient;
.super Landroid/webkit/WebViewClient;
.source "DubClient.java"


.field public a:Lcom/tamildub/app/MainActivity;


.method public constructor <init>(Lcom/tamildub/app/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Landroid/webkit/WebViewClient;-><init>()V

    iput-object p1, p0, Lcom/tamildub/app/DubClient;->a:Lcom/tamildub/app/MainActivity;

    return-void
.end method

.method public inject(Landroid/webkit/WebView;)V
    .locals 2

    iget-object v0, p0, Lcom/tamildub/app/DubClient;->a:Lcom/tamildub/app/MainActivity;

    iget-object v0, v0, Lcom/tamildub/app/MainActivity;->bridge:Lcom/tamildub/app/Bridge;

    if-eqz v0, :done

    iget-object v0, v0, Lcom/tamildub/app/Bridge;->script:Ljava/lang/String;

    if-eqz v0, :done

    const/4 v1, 0x0

    invoke-virtual {p1, v0, v1}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    :done
    return-void
.end method

.method public onPageFinished(Landroid/webkit/WebView;Ljava/lang/String;)V
    .locals 0

    invoke-virtual {p0, p1}, Lcom/tamildub/app/DubClient;->inject(Landroid/webkit/WebView;)V

    return-void
.end method

.method public doUpdateVisitedHistory(Landroid/webkit/WebView;Ljava/lang/String;Z)V
    .locals 0

    invoke-virtual {p0, p1}, Lcom/tamildub/app/DubClient;->inject(Landroid/webkit/WebView;)V

    return-void
.end method

.method public shouldOverrideUrlLoading(Landroid/webkit/WebView;Ljava/lang/String;)Z
    .locals 2

    if-eqz p2, :allow

    const-string v0, "http"

    invoke-virtual {p2, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z

    move-result v1

    if-nez v1, :allow

    const/4 v0, 0x1

    return v0

    :allow
    const/4 v0, 0x0

    return v0
.end method

.method public shouldOverrideUrlLoading(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Z
    .locals 1

    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->getUrl()Landroid/net/Uri;

    move-result-object v0

    invoke-virtual {v0}, Landroid/net/Uri;->toString()Ljava/lang/String;

    move-result-object v0

    invoke-virtual {p0, p1, v0}, Lcom/tamildub/app/DubClient;->shouldOverrideUrlLoading(Landroid/webkit/WebView;Ljava/lang/String;)Z

    move-result v0

    return v0
.end method
